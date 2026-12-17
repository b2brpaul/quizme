"use client"

import { CalendarClock, TrendingUp } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"
import { readyForecast, tomorrowSize } from "@/lib/par-coeur"
import { safeTimeZone } from "@/lib/day"
import type { TextPassage } from "@/types"
import { forecastLabel, tomorrowLabel } from "@/lib/par-coeur-labels"

/** End of a Keep: what it gained, what comes tomorrow, when the text will be ready. */
export function DailyLoop({ passages, gain, targetDate }: { passages: TextPassage[]; gain: number; targetDate: string | null }) {
  const { dict } = useI18n()
  const t = dict.parCoeur
  const tz = safeTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone)
  const now = new Date()
  const tomorrow = tomorrowSize(passages, targetDate, now, tz)
  const forecast = readyForecast(passages, targetDate, now, tz)
  return (
    <div className="mt-4 space-y-2 text-sm">
      {gain > 0 && (
        <p className="flex items-center gap-2 font-semibold text-emerald-700">
          <TrendingUp className="h-4 w-4" />
          {t.gainToday.replace("{n}", String(gain))}
        </p>
      )}
      <p className="flex items-center gap-2 text-slate-700">
        <CalendarClock className="h-4 w-4 text-indigo-600" />
        {tomorrowLabel(t, tomorrow)}
      </p>
      <p className="text-slate-500">{forecastLabel(t, forecast)}</p>
    </div>
  )
}
