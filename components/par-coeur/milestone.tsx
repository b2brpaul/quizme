"use client"

import { useEffect } from "react"
import { Flag, Sparkles } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"
import { haptic } from "@/lib/haptic"
import { READY_AT } from "@/lib/milestones"

/** A milestone reached in this Keep: one card, one short vibration, no fanfare. */
export function Milestone({ value }: { value: number }) {
  const { dict } = useI18n()
  const t = dict.parCoeur
  useEffect(() => {
    haptic([20, 60, 20])
  }, [])
  const ready = value >= READY_AT
  return (
    <div className="animate-milestone flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-400 text-white">
        {ready ? <Sparkles className="h-5 w-5" /> : <Flag className="h-5 w-5" />}
      </div>
      <div>
        <p className="font-semibold text-amber-950">{ready ? t.milestoneReady : t.milestone.replace("{n}", String(value))}</p>
        <p className="text-sm text-amber-900">{ready ? t.milestoneReadyBody : t.milestoneBody}</p>
      </div>
    </div>
  )
}
