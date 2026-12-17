"use client"

import { useEffect, useState } from "react"
import { useI18n } from "@/components/i18n/locale-provider"
import { readRehearsal } from "@/lib/rehearsal-store"

/** "Last run-through: 18/24 without help", read from the device. */
export function LastRehearsal({ textId }: { textId: string }) {
  const { dict } = useI18n()
  const [last, setLast] = useState<{ ok: number; n: number } | null>(null)
  useEffect(() => {
    setLast(readRehearsal(textId).last ?? null)
  }, [textId])
  if (!last) return null
  return (
    <p className="w-full text-sm text-indigo-100">
      {dict.parCoeur.rehearsalLastShort.replace("{ok}", String(last.ok)).replace("{n}", String(last.n))}
    </p>
  )
}
