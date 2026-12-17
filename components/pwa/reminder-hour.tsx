"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"
import { Clock } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"
import { createClient } from "@/lib/supabase/client"
import { safeTimeZone } from "@/lib/day"

export const DEFAULT_REMIND_HOUR = 18
const HOURS = Array.from({ length: 18 }, (_, i) => i + 6) // 6 h → 23 h

/**
 * The hour of the daily reminder, in the user's own time zone (migration
 * 012). Hidden while the column does not exist yet.
 */
export function ReminderHour({ className = "" }: { className?: string }) {
  const { dict } = useI18n()
  const N = dict.notifications
  const [hour, setHour] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    const supabase = createClient()
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return
      supabase
        .from("profiles")
        .select("remind_hour")
        .eq("id", data.user.id)
        .maybeSingle()
        .then(({ data: row, error }) => {
          if (cancelled || error || !row) return
          setHour((row as { remind_hour: number | null }).remind_hour ?? DEFAULT_REMIND_HOUR)
        })
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function save(h: number) {
    setHour(h)
    const supabase = createClient()
    const { data } = await supabase.auth.getUser()
    if (!data.user) return
    const tz = safeTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone)
    const { error } = await supabase.from("profiles").update({ remind_hour: h, remind_tz: tz }).eq("id", data.user.id)
    if (error) toast.error(N.error)
    else toast.success(N.hourSaved.replace("{h}", String(h)))
  }

  if (hour === null) return null
  return (
    <label className={`flex items-center justify-between gap-2 text-sm ${className}`}>
      <span className="flex items-center">
        <Clock className="mr-2 h-4 w-4 text-muted-foreground" />
        {N.hourLabel}
      </span>
      <select
        className="rounded-md border bg-white px-2 py-1 text-sm"
        value={hour}
        onChange={(e) => void save(Number(e.target.value))}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {N.hourOption.replace("{h}", String(h))}
          </option>
        ))}
      </select>
    </label>
  )
}
