import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { isLocale } from "@/lib/i18n"

// Web Push subscription management (own rows only, RLS-enforced).
// The daily push itself is sent by /api/cron/push-reminders (server-side).

const bodySchema = z.object({
  endpoint: z.string().url().max(2048),
  p256dh: z.string().min(1).max(255),
  auth: z.string().min(1).max(255),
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
      { error: "invalid_body", message: "endpoint (url), p256dh and auth are required." },
      { status: 400 }
    )
  }

  const cookieLocale = request.cookies.get("qm_locale")?.value
  const locale = isLocale(cookieLocale) ? cookieLocale : "fr"

  const { error } = await supabase
    .from("push_subscriptions")
    .upsert(
      {
        user_id: user.id,
        endpoint: parsed.data.endpoint,
        p256dh: parsed.data.p256dh,
        auth: parsed.data.auth,
        locale,
      },
      { onConflict: "endpoint" }
    )

  if (error) {
    return NextResponse.json({ error: "upsert_failed" }, { status: 503 })
  }

  return NextResponse.json({ ok: true })
}

const deleteSchema = z.object({
  endpoint: z.string().url().max(2048),
})

export async function DELETE(request: NextRequest) {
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

  const parsed = deleteSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 })
  }

  await supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", parsed.data.endpoint)
    .eq("user_id", user.id)

  return NextResponse.json({ ok: true })
}
