import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { evaluateAnswer } from "@/lib/ai-evaluate"

// Per-user daily quota of AI evaluations (DB-backed via ai_usage table).
// Exact-match answers never reach this endpoint (client-side quickEvaluate).
const DAILY_AI_LIMIT = Number(process.env.AI_DAILY_EVAL_LIMIT ?? 30)

const bodySchema = z.object({
  expected_answer: z.string().min(1).max(2000),
  user_answer: z.string().min(1).max(2000),
})

export async function POST(request: NextRequest) {
  // Check API key is configured
  if (!process.env.MISTRAL_API_KEY) {
    return NextResponse.json(
      {
        error: "api_key_missing",
        message: "MISTRAL_API_KEY is not set. Add it in your Vercel environment variables.",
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

  // Daily per-user quota (atomic, DB-backed)
  const { data: usageToday, error: usageError } = await supabase.rpc("bump_ai_usage")
  if (usageError || usageToday == null) {
    return NextResponse.json(
      { error: "quota_check_failed", message: "Could not check AI usage quota." },
      { status: 503 }
    )
  }

  if (usageToday > DAILY_AI_LIMIT) {
    return NextResponse.json(
      {
        error: "quota_exceeded",
        message: `Daily AI evaluation limit reached (${DAILY_AI_LIMIT}/day). Self-evaluation stays free and unlimited.`,
        limit: DAILY_AI_LIMIT,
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
      ai_remaining_today: Math.max(0, DAILY_AI_LIMIT - usageToday),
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
