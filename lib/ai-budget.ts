// Per-user monthly AI budget, in real cost (micro-USD from the API's token
// counts) with an atomic reserve/settle gate — migration 014.
//
// Sizing rule (Paul, 19/12): keep a 60 % margin. A paid plan may spend at most
// 40 % of its net revenue on AI: Pass Texte 9,99 € TTC → ~7,90 € net → 3,16 €.
// The free plan earns nothing, so its budget is an acquisition cost (env).
// Costs are counted 1 $ = 1 € unless AI_EUR_PER_USD says otherwise (the
// conservative default: the dollar is worth less than a euro).

import type { SupabaseClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { AI_KINDS, RESERVE_MICRO, remainingActions, type AiKind } from "@/lib/ai-cost"

export { AI_KINDS, type AiKind }

function envNumber(name: string, fallback: number): number {
  const v = Number(process.env[name])
  return Number.isFinite(v) && v >= 0 ? v : fallback
}

export function monthlyBudgetEur(plan: string | null | undefined): number {
  return plan === "pro" ? envNumber("AI_BUDGET_PRO_EUR", 3.16) : envNumber("AI_BUDGET_FREE_EUR", 0.25)
}

function eurToMicroUsd(eur: number): number {
  const eurPerUsd = envNumber("AI_EUR_PER_USD", 1) || 1
  return Math.round((eur / eurPerUsd) * 1e6)
}

export interface AiBudget {
  /** false when the spend table is unreachable (migration 014 not applied). */
  available: boolean
  plan: string
  budgetEur: number
  budgetMicro: number
  spentMicro: number
  byKind: Record<AiKind, { calls: number; costMicro: number; remaining: number }>
  /** First day of next month (UTC), when the budget resets. */
  resetsOn: string
}

function monthStart(d = new Date()): string {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString().slice(0, 10)
}

function nextMonthStart(d = new Date()): string {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString().slice(0, 10)
}

export async function getAiBudget(supabase: SupabaseClient, userId: string): Promise<AiBudget> {
  const [{ data: profile }, { data: rows, error }] = await Promise.all([
    supabase.from("profiles").select("plan").eq("id", userId).maybeSingle(),
    supabase.from("ai_spend").select("kind, calls, cost_micro").eq("user_id", userId).eq("month", monthStart()),
  ])
  const plan = (profile?.plan as string | undefined) ?? "free"
  const budgetEur = monthlyBudgetEur(plan)
  const budgetMicro = eurToMicroUsd(budgetEur)

  const raw = Object.fromEntries(AI_KINDS.map((k) => [k, { calls: 0, costMicro: 0 }])) as Record<
    AiKind,
    { calls: number; costMicro: number }
  >
  for (const r of rows ?? []) {
    const k = r.kind as AiKind
    if (raw[k]) raw[k] = { calls: Number(r.calls) || 0, costMicro: Number(r.cost_micro) || 0 }
  }
  const spentMicro = AI_KINDS.reduce((s, k) => s + raw[k].costMicro, 0)
  const left = Math.max(0, budgetMicro - spentMicro)
  const byKind = Object.fromEntries(
    AI_KINDS.map((k) => [k, { ...raw[k], remaining: remainingActions(left, raw[k].calls, raw[k].costMicro, k) }]),
  ) as AiBudget["byKind"]

  if (error) console.error("AI budget unavailable (migration 014?):", error.message)
  return { available: !error, plan, budgetEur, budgetMicro, spentMicro, byKind, resetsOn: nextMonthStart() }
}

export interface AiGate {
  blocked: NextResponse | null
  budget: AiBudget
  /** Pass to generateJson: swaps the reservation for the real cost. */
  onCost: (costMicro: number) => Promise<void>
  /** Call when the route is done (finally): frees the reservation if no cost was recorded. */
  done: () => Promise<void>
}

/**
 * Atomically reserves an estimate for this call against the plan's monthly
 * budget (parallel requests cannot all slip under the cap). Refuses with 429
 * quota_exceeded when the budget is spent, and fails closed (503) when the
 * budget cannot be checked.
 */
export async function guardAiBudget(supabase: SupabaseClient, userId: string, kind: AiKind): Promise<AiGate> {
  const budget = await getAiBudget(supabase, userId)
  const estimate = RESERVE_MICRO[kind]
  let settled = true
  const settle = async (cost: number) => {
    if (settled) return
    settled = true
    const { error } = await supabase.rpc("settle_ai_spend", { p_kind: kind, p_estimate: estimate, p_cost_micro: cost })
    if (error) console.error("settle_ai_spend failed:", error.message)
  }
  const gate = (blocked: NextResponse | null): AiGate => ({
    blocked,
    budget,
    onCost: settle,
    done: () => settle(0),
  })

  const { data: ok, error } = await supabase.rpc("reserve_ai_spend", {
    p_kind: kind,
    p_estimate: estimate,
    p_budget: budget.budgetMicro,
  })
  if (error || typeof ok !== "boolean") {
    console.error("reserve_ai_spend failed:", error?.message ?? ok)
    return gate(NextResponse.json({ error: "quota_check_failed", message: "Could not check the AI budget." }, { status: 503 }))
  }
  if (!ok) {
    return gate(
      NextResponse.json(
        { error: "quota_exceeded", kind, resets_on: budget.resetsOn, message: "Monthly AI budget reached." },
        { status: 429 },
      ),
    )
  }
  settled = false
  return gate(null)
}
