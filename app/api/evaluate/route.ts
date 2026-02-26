import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { evaluateAnswer } from "@/lib/ai-evaluate"

export async function POST(request: NextRequest) {
  // Verify authentication
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const body = await request.json()
  const { expected_answer, user_answer } = body

  if (!expected_answer || !user_answer) {
    return NextResponse.json(
      { error: "Missing expected_answer or user_answer" },
      { status: 400 }
    )
  }

  try {
    const result = await evaluateAnswer(expected_answer, user_answer)
    return NextResponse.json(result)
  } catch (error) {
    console.error("AI evaluation error:", error)
    // Fallback: return a self-evaluate mode response
    return NextResponse.json(
      {
        error: "ai_unavailable",
        message: "AI evaluation is temporarily unavailable.",
      },
      { status: 503 }
    )
  }
}
