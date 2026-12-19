// Per-user monthly AI budget, in real cost (micro-USD from the API's token
// counts, recorded by record_ai_spend — migration 014).
//
// Sizing rule (Paul, 19/12): keep a 60 % margin. A paid plan may spend at most
// 40 % of its net revenue on AI: Pass Texte 9,99 € TTC → ~7,90 € net → 3,16 €.
// The free plan earns nothing, so its budget is an acquisition cost (env).
// Costs are counted 1 $ = 1 € unless AI_EUR_PER_USD says otherwise (the
// conservative default: the dollar is worth less than a euro).

import type { SupabaseClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { AI_KINDS, remainingActions, type AiKind } from "@/lib/ai-cost"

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

/**
 * Refuses the call (429 quota_exceeded) when the monthly budget is spent.
 * Fails open if the spend table is unreachable, so a missing migration never
 * blocks the app; the error is logged.
 */
export async function guardAiBudget(
  supabase: SupabaseClient,
  userId: string,
  kind: AiKind,
): Promise<{ blocked: NextResponse | null; budget: AiBudget }> {
  const budget = await getAiBudget(supabase, userId)
  if (budget.available && budget.spentMicro >= budget.budgetMicro) {
    return {
      blocked: NextResponse.json(
        { error: "quota_exceeded", kind, resets_on: budget.resetsOn, message: "Monthly AI budget reached." },
        { status: 429 },
      ),
      budget,
    }
  }
  return { blocked: null, budget }
}

/** onCost callback for generateJson: charges the call to the user's month. */
export function recordSpend(supabase: SupabaseClient, kind: AiKind) {
  return async (costMicro: number) => {
    const { error } = await supabase.rpc("record_ai_spend", { p_kind: kind, p_cost_micro: costMicro })
    if (error) console.error("record_ai_spend failed:", error.message)
  }
}
