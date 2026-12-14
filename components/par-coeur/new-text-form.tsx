"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/components/i18n/locale-provider"
import { splitPassages } from "@/lib/par-coeur"
import type { TextKind } from "@/types"

const KINDS: TextKind[] = ["theatre", "speech", "oral", "pitch", "other"]
const MAX_PASSAGES = 300

export function NewTextForm({ onCancel }: { onCancel?: () => void }) {
  const { dict } = useI18n()
  const t = dict.parCoeur
  const router = useRouter()
  const [title, setTitle] = useState("")
  const [kind, setKind] = useState<TextKind>("speech")
  const [date, setDate] = useState("")
  const [content, setContent] = useState("")
  const [loading, setLoading] = useState(false)

  const passages = useMemo(() => splitPassages(content), [content])
  const tooLong = passages.length > MAX_PASSAGES
  const today = new Date().toISOString().slice(0, 10)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || passages.length === 0 || tooLong) return
    setLoading(true)
    const supabase = createClient()
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("not signed in")
      const { data: text, error } = await supabase
        .from("texts")
        .insert({ user_id: user.id, title: title.trim(), kind, target_date: date || null })
        .select("id")
        .single()
      if (error || !text) throw error ?? new Error("insert failed")
      const { error: pErr } = await supabase.from("text_passages").insert(
        passages.map((p, i) => ({ text_id: text.id, user_id: user.id, position: i, content: p })),
      )
      if (pErr) {
        await supabase.from("texts").delete().eq("id", text.id)
        throw pErr
      }
      router.push(`/dashboard/par-coeur/${text.id}/dose`)
    } catch {
      toast.error(t.createError)
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-border bg-white p-5 sm:p-6 shadow-sm">
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <div className="space-y-1.5">
          <Label htmlFor="pc-title">{t.formTitle}</Label>
          <Input
            id="pc-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.formTitlePlaceholder}
            maxLength={200}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pc-date">{t.formDate}</Label>
          <Input id="pc-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>{t.formKind}</Label>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                kind === k ? "border-indigo-600 bg-indigo-600 text-white" : "border-border text-slate-600 hover:bg-accent"
              }`}
            >
              {t.kinds[k]}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pc-text">{t.formText}</Label>
        <Textarea
          id="pc-text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={t.formTextPlaceholder}
          className="min-h-[220px] text-base leading-relaxed"
          required
        />
        {passages.length > 0 && (
          <p className={`text-sm ${tooLong ? "text-rose-600" : "text-muted-foreground"}`}>
            {tooLong
              ? t.formTooLong.replace("{n}", String(MAX_PASSAGES))
              : t.formPassages.replace("{n}", String(passages.length))}
          </p>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            ✕
          </Button>
        )}
        <Button type="submit" size="lg" disabled={loading || !title.trim() || passages.length === 0 || tooLong}>
          {loading ? t.formCreating : t.formSubmit}
        </Button>
      </div>
    </form>
  )
}
