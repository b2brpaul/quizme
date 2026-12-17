"use client"

import { useSyncExternalStore } from "react"
import { useI18n } from "@/components/i18n/locale-provider"

const noop = () => () => {}

/** "Last run-through: 18/24 without help", read from the device. */
export function LastRehearsal({ textId }: { textId: string }) {
  const { dict } = useI18n()
  const raw = useSyncExternalStore(
    noop,
    () => localStorage.getItem(`qm_rehearsal_${textId}`),
    () => null,
  )
  let last: { ok: number; n: number } | undefined
  try {
    last = raw ? JSON.parse(raw).last : undefined
  } catch {
    last = undefined
  }
  if (!last) return null
  return (
    <p className="w-full text-sm text-indigo-100">
      {dict.parCoeur.rehearsalLastShort.replace("{ok}", String(last.ok)).replace("{n}", String(last.n))}
    </p>
  )
}
