import { NextRequest, NextResponse } from "next/server"
import webpush from "web-push"
import { createClient } from "@supabase/supabase-js"
import { getDictionary } from "@/lib/i18n"

/**
 * Push reminders, at the hour each user chose (migration 012).
 * - Called every hour by Supabase pg_cron (migration 013) with
 *   `Bearer $REMINDER_CRON_SECRET`, or by Vercel Cron with `Bearer $CRON_SECRET`.
 * - A user is reminded when their local hour is their reminder hour, at
 *   most once per local day (last_reminded_on). Before migration 012 the
 *   RPC has no hour: everyone due is reminded, as before.
 * - Data: service-role Supabase client (server-side only) → cron_push_targets()
 *   RPC (executable only by service_role), returns subscriptions + due counts.
 * - Anti-nagging: skips users with 0 due cards or who already reviewed today.
 * - Cleanup: deletes subscriptions the push service reports gone (404/410).
 */

interface PushTarget {
  endpoint: string
  p256dh: string
  auth: string
  locale: "fr" | "en"
  due: number
  reviewed_today: boolean
  /** Migration 012: chosen hour, current local hour, already reminded today. */
  remind_hour?: number
  local_hour?: number
  reminded_today?: boolean
  local_date?: string
}

function buildPayload(locale: "fr" | "en", due: number) {
  const dict = getDictionary(locale)
  const body =
    due === 1 ? dict.notifications.pushBodyOne : dict.notifications.pushBody.replace("{n}", String(due))
  return {
    title: dict.notifications.pushTitle,
    body,
    url: "/dashboard",
  }
}

export async function GET(request: NextRequest) {
  const secrets = [process.env.CRON_SECRET, process.env.REMINDER_CRON_SECRET].filter(Boolean)
  if (secrets.length > 0) {
    const auth = request.headers.get("authorization")
    if (!secrets.some((s) => auth === `Bearer ${s}`)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
  }

  if (
    !process.env.VAPID_PRIVATE_KEY ||
    !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY ||
    !process.env.NEXT_PUBLIC_SUPABASE_URL
  ) {
    return NextResponse.json(
      { error: "missing_env", message: "VAPID_PRIVATE_KEY, NEXT_PUBLIC_VAPID_PUBLIC_KEY and SUPABASE_SERVICE_ROLE_KEY are required." },
      { status: 503 }
    )
  }

  webpush.setVapidDetails(
    "mailto:paulbdc@gmail.com",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  )

  const service = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  )

  const { data, error } = await service.rpc("cron_push_targets")
  if (error || !Array.isArray(data)) {
    return NextResponse.json({ error: "targets_failed", message: error?.message }, { status: 503 })
  }
  const targets = data as PushTarget[]

  let sent = 0
  let skipped = 0
  let cleaned = 0

  for (const target of targets) {
    const notNow = target.local_hour !== undefined && target.remind_hour !== undefined && target.local_hour !== target.remind_hour
    if (target.due === 0 || target.reviewed_today || target.reminded_today || notNow) {
      skipped++
      continue
    }
    try {
      await webpush.sendNotification(
        {
          endpoint: target.endpoint,
          keys: { p256dh: target.p256dh, auth: target.auth },
        },
        JSON.stringify(buildPayload(target.locale, target.due))
      )
      sent++
      if (target.local_date) {
        await service
          .from("push_subscriptions")
          .update({ last_reminded_on: target.local_date })
          .eq("endpoint", target.endpoint)
      }
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) {
        // Subscription expired/unsubscribed: remove it
        await service.from("push_subscriptions").delete().eq("endpoint", target.endpoint)
        cleaned++
      }
      // Other errors: skip, logged below via response count only (no PII)
    }
  }

  return NextResponse.json({ ok: true, targets: targets.length, sent, skipped, cleaned })
}

