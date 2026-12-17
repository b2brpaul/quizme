"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Loader2, Sparkles } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useI18n } from "@/components/i18n/locale-provider"
import { splitPassages } from "@/lib/par-coeur"

/**
 * Onboarding by doing (audit UX lot 7): a 4-line public-domain poem,
 * saved as a text, and straight into a first Keep. No tour, no form.
 */
export function StartSample() {
  const { dict } = useI18n()
  const h = dict.home
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function start() {
    setBusy(true)
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("not signed in")
      const { data: text, error } = await supabase
        .from("texts")
        .insert({ user_id: user.id, title: h.sampleTitle, kind: "other", target_date: null })
        .select("id")
        .single()
      if (error || !text) throw error ?? new Error("insert failed")
      const rows = splitPassages(h.sampleText).map((content, i) => ({ text_id: text.id, user_id: user.id, position: i, content }))
      const { error: pErr } = await supabase.from("text_passages").insert(rows)
      if (pErr) throw pErr
      router.push(`/dashboard/par-coeur/${text.id}/keep`)
    } catch {
      toast.error(dict.parCoeur.createError)
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={start}
      disabled={busy}
      className="group flex w-full items-center gap-4 rounded-2xl border border-indigo-600 bg-indigo-600 p-5 text-left text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-80"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20">
        {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <Sparkles className="h-6 w-6" />}
      </span>
      <span className="min-w-0">
        <span className="block text-lg font-semibold">{h.sampleCta}</span>
        <span className="block text-sm text-white/80">{h.sampleSub}</span>
      </span>
    </button>
  )
}
