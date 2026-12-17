"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Repeat } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/components/i18n/locale-provider"
import { createClient } from "@/lib/supabase/client"

/**
 * After day J: keep the text in memory. The date is removed, so the text
 * goes back to "in progress" and its passages come back at their Leitner
 * intervals (days, then weeks): a light maintenance Keep, not a new course.
 */
export function KeepAfterJ({ textId }: { textId: string }) {
  const { dict } = useI18n()
  const t = dict.parCoeur
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function keep() {
    setBusy(true)
    const { error } = await createClient().from("texts").update({ target_date: null }).eq("id", textId)
    setBusy(false)
    if (error) return toast.error(t.maintainFailed)
    toast.success(t.maintainOn)
    router.refresh()
  }

  return (
    <Button size="sm" variant="outline" className="mt-3 gap-2 border-emerald-300 bg-white text-emerald-900" disabled={busy} onClick={keep}>
      <Repeat className="h-4 w-4" />
      {t.maintainCta}
    </Button>
  )
}
