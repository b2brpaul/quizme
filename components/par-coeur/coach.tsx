"use client"

import { useEffect, useState } from "react"
import { Lightbulb } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"

export interface KeepJournalEntry {
  text: string
  success: boolean
  misses: number
  missedWords: string[]
}

/**
 * One coaching note after a Keep. Asks the AI only when something was
 * missed; a clean Keep gets a plain line, no AI call.
 */
export function Coach({
  journal,
  kind,
  daysLeft,
  mastery,
}: {
  journal: KeepJournalEntry[]
  kind: string
  daysLeft: number | null
  mastery: number
}) {
  const { dict, locale } = useI18n()
  const t = dict.parCoeur
  const struggled = journal.filter((j) => !j.success || j.misses > 0 || j.missedWords.length > 0)
  const [tip, setTip] = useState<string | null>(null)
  const [state, setState] = useState<"idle" | "loading" | "done" | "failed">(struggled.length ? "loading" : "idle")

  useEffect(() => {
    if (struggled.length === 0) return
    let cancelled = false
    fetch("/api/par-coeur/coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locale,
        kind,
        daysLeft,
        mastery,
        passages: struggled.slice(0, 12).map((j) => ({ ...j, text: j.text.slice(0, 1200), missedWords: j.missedWords.slice(0, 40) })),
      }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: { tip: string }) => {
        if (cancelled) return
        setTip(d.tip)
        setState("done")
      })
      .catch(() => !cancelled && setState("failed"))
    return () => {
      cancelled = true
    }
    // Once per Keep.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (state === "failed") return null
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-left">
      <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wide text-indigo-700">{t.coachTitle}</p>
        {state === "idle" && <p className="mt-1 text-sm text-slate-700">{t.coachClean}</p>}
        {state === "loading" && <p className="mt-1 animate-pulse text-sm text-slate-500">{t.coachLoading}</p>}
        {state === "done" && tip && <p className="mt-1 text-sm text-slate-800">{tip}</p>}
      </div>
    </div>
  )
}
