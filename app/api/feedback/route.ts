import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"

// Beta feedback loop: rating (1-5) + optional free text.
// Anti-spam: max 5 submissions per user per rolling 24h.

const bodySchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  text: z.string().trim().max(2000).optional().default(""),
})

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 })
  }

  const parsed = bodySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_body", message: "rating must be 1-5; text max 2000 chars." },
      { status: 400 }
    )
  }

  // Rolling 24h rate limit (relies on the "users read own feedback" RLS policy)
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const { count } = await supabase
    .from("feedback")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", since)

  if ((count ?? 0) >= 5) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 })
  }

  const { error } = await supabase.from("feedback").insert({
    user_id: user.id,
    rating: parsed.data.rating,
    text: parsed.data.text || null,
  })

  if (error) {
    return NextResponse.json({ error: "insert_failed" }, { status: 503 })
  }

  return NextResponse.json({ ok: true })
}
