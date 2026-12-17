import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { generateJson, isAiConfigured } from "@/lib/ai"

// Mode Par cœur: one short coaching note at the end of a Keep, from what
// went wrong in it (passages missed, words forgotten). Only called when
// something was missed. Counts on the monthly "gen" AI counter.
export const maxDuration = 30

const MONTHLY_LIMIT = Number(process.env.AI_MONTHLY_EXTRACT_LIMIT ?? 300)

const bodySchema = z.object({
  locale: z.enum(["fr", "en"]),
  kind: z.string().max(20),
  daysLeft: z.number().int().nullable(),
  mastery: z.number().min(0).max(100),
  passages: z
    .array(
      z.object({
        text: z.string().max(1200),
        success: z.boolean(),
        misses: z.number().int().min(0).max(10),
        missedWords: z.array(z.string().max(40)).max(40),
      }),
    )
    .min(1)
    .max(12),
})

const resultSchema = z.object({ tip: z.string().min(1).max(400) })
const jsonSchema = {
  type: "object",
  properties: { tip: { type: "string" } },
  required: ["tip"],
  additionalProperties: false,
}

export async function POST(request: NextRequest) {
  if (!isAiConfigured()) return NextResponse.json({ error: "api_key_missing" }, { status: 503 })
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: "invalid_body" }, { status: 400 })
  const body = parsed.data

  const { data: quota, error: quotaError } = await supabase.rpc("bump_ai_quota", { p_kind: "gen" })
  if (quotaError || quota?.month == null) return NextResponse.json({ error: "quota_check_failed" }, { status: 503 })
  if (quota.month > MONTHLY_LIMIT) return NextResponse.json({ error: "quota_exceeded" }, { status: 429 })

  const lang = body.locale === "fr" ? "French, informal 'tu'" : "English"
  const system = [
    "You are a calm, precise memorisation coach in an app that helps people learn a text by heart (play, speech, oral exam, pitch).",
    `Write in ${lang}. Give ONE concrete tip of at most 2 short sentences, about the specific words or passages the user just struggled with.`,
    "Name the tricky words or the passage start when useful, and suggest a concrete technique (an image, the first letters, linking to the previous line, saying it out loud, the rhythm).",
    "No praise inflation, no emojis, no generic advice, no medical claims. Do not repeat the whole passage.",
  ].join(" ")
  const user_ = JSON.stringify({
    kind: body.kind,
    days_left_before_the_day: body.daysLeft,
    mastery_percent: body.mastery,
    passages: body.passages,
  })

  try {
    const result = await generateJson({
      system,
      user: user_,
      schema: resultSchema,
      jsonSchema,
      maxTokens: 300,
      thinking: false,
    })
    return NextResponse.json(result)
  } catch (e) {
    console.error("coach failed", e)
    return NextResponse.json({ error: "ai_failed" }, { status: 502 })
  }
}
