"use client"

import { useSyncExternalStore, useState } from "react"
import { Bell } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/components/i18n/locale-provider"
import { usePush } from "@/components/pwa/notification-toggle"
import { ReminderHour } from "@/components/pwa/reminder-hour"

const DISMISS_KEY = "qm_reminder_prompt_dismissed"
const noop = () => () => {}

/**
 * Asks for the daily reminder at the moment it makes sense: right after a
 * finished Keep (audit UX lot 7), instead of hiding it in the account menu.
 */
export function ReminderPrompt() {
  const { dict } = useI18n()
  const N = dict.notifications
  const { checked, subscribed, busy, enable } = usePush()
  const dismissedStored = useSyncExternalStore(noop, () => localStorage.getItem(DISMISS_KEY) === "1", () => true)
  const [dismissed, setDismissed] = useState(false)

  if (!checked || subscribed || dismissedStored || dismissed) return null

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1")
    setDismissed(true)
  }

  return (
    <div className="flex items-start gap-4 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-left">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-indigo-600">
        <Bell className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <p className="font-semibold text-indigo-950">{N.promptTitle}</p>
          <p className="text-sm text-indigo-900/80">{N.promptBody}</p>
        </div>
        <ReminderHour className="max-w-xs text-indigo-950" />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={enable}>
            {N.promptYes}
          </Button>
          <Button size="sm" variant="ghost" onClick={dismiss}>
            {N.promptNo}
          </Button>
        </div>
      </div>
    </div>
  )
}
