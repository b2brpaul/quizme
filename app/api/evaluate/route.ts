import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { evaluateAnswer } from "@/lib/ai-evaluate"
import { isAiConfigured } from "@/lib/ai"
import { guardAiBudget } from "@/lib/ai-budget"

// Two layers of protection:
//  - DAILY_AI_LIMIT: anti-abuse cap per user per day (server-side, DB-backed)
//  - the monthly AI budget of the user's plan (lib/ai-budget.ts)
// Exact-match answers never reach this endpoint (client-side quickEvaluate).
const DAILY_AI_LIMIT = Number(process.env.AI_DAILY_EVAL_LIMIT ?? 60)

const bodySchema = z.object({
  expected_answer: z.string().min(1).max(2000),
  user_answer: z.string().min(1).max(2000),
})

export async function POST(request: NextRequest) {
  // Check API key is configured
  if (!isAiConfigured()) {
    return NextResponse.json(
      {
        error: "api_key_missing",
        message: "ANTHROPIC_API_KEY is not set. Add it in your Vercel environment variables.",
      },
      { status: 503 }
    )
  }

  // Verify authentication
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  // Validate body (shape + length caps)
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 })
  }

  const parsed = bodySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_body", message: "expected_answer and user_answer are required (max 2000 chars each)." },
      { status: 400 }
    )
  }

  // Atomic daily anti-abuse counter (DB-backed)
  const { data: quota, error: quotaError } = await supabase.rpc("bump_ai_quota", {
    p_kind: "eval",
  })
  const dayCount = quota?.day

  if (quotaError || dayCount == null) {
    return NextResponse.json(
      { error: "quota_check_failed", message: "Could not check AI usage quota." },
      { status: 503 }
    )
  }

  if (dayCount > DAILY_AI_LIMIT) {
    return NextResponse.json(
      {
        error: "rate_limited",
        message: "Too many AI evaluations today. Self-evaluation stays free and unlimited.",
        limit: DAILY_AI_LIMIT,
      },
      { status: 429 }
    )
  }

  // Budget gate last, right before the AI call: any earlier refusal frees nothing.
  const gate = await guardAiBudget(supabase, user.id, "eval")
  if (gate.blocked) return gate.blocked

  try {
    const result = await evaluateAnswer(
      parsed.data.expected_answer,
      parsed.data.user_answer,
      gate.onCost
    )
    return NextResponse.json({
      ...result,
      ai_remaining_today: Math.max(0, DAILY_AI_LIMIT - dayCount),
    })
  } catch (error) {
    console.error("AI evaluation error:", error)
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json(
      {
        error: "ai_unavailable",
        message,
      },
      { status: 503 }
    )
  } finally {
    await gate.done()
  }
}
