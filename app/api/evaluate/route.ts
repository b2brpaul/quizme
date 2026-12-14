import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { evaluateAnswer } from "@/lib/ai-evaluate"
import { isAiConfigured } from "@/lib/ai"

// Two layers of protection:
//  - DAILY_AI_LIMIT: anti-abuse cap per user per day (server-side, DB-backed)
//  - MONTHLY_AI_LIMIT: free-plan monthly AI quota (freemium offer)
// Exact-match answers never reach this endpoint (client-side quickEvaluate).
const DAILY_AI_LIMIT = Number(process.env.AI_DAILY_EVAL_LIMIT ?? 60)
const MONTHLY_AI_LIMIT = Number(process.env.AI_MONTHLY_EVAL_LIMIT ?? 30)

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

  // Atomic daily + monthly quota (DB-backed)
  const { data: quota, error: quotaError } = await supabase.rpc("bump_ai_quota", {
    p_kind: "eval",
  })
  const dayCount = quota?.day
  const monthCount = quota?.month

  if (quotaError || dayCount == null || monthCount == null) {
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

  if (monthCount > MONTHLY_AI_LIMIT) {
    return NextResponse.json(
      {
        error: "quota_exceeded",
        message: `Monthly free AI evaluation limit reached (${MONTHLY_AI_LIMIT}/month). Self-evaluation stays free and unlimited.`,
        limit: MONTHLY_AI_LIMIT,
      },
      { status: 429 }
    )
  }

  try {
    const result = await evaluateAnswer(
      parsed.data.expected_answer,
      parsed.data.user_answer
    )
    return NextResponse.json({
      ...result,
      ai_remaining_today: Math.max(0, DAILY_AI_LIMIT - dayCount),
      ai_remaining_month: Math.max(0, MONTHLY_AI_LIMIT - monthCount),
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
  }
}
