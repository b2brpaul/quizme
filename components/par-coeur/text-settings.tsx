"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Pencil } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/components/i18n/locale-provider"
import type { LearnText, TextKind, TextPassage } from "@/types"

const KINDS: TextKind[] = ["speech", "oral", "pitch", "other"]

interface Props {
  text: LearnText
  passages: Pick<TextPassage, "id" | "position" | "content" | "dialogue">[]
}

export function TextSettings({ text, passages }: Props) {
  const { dict } = useI18n()
  const t = dict.parCoeur
  const router = useRouter()
  const [title, setTitle] = useState(text.title)
  const [date, setDate] = useState(text.target_date ?? "")
  const [kind, setKind] = useState<TextKind>(text.kind)
  const [saving, setSaving] = useState(false)
  const [items, setItems] = useState(passages)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const isTheatre = text.kind === "theatre"

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setSaving(true)
    const { error } = await createClient()
      .from("texts")
      .update({ title: title.trim(), target_date: date || null, kind, updated_at: new Date().toISOString() })
      .eq("id", text.id)
    setSaving(false)
    if (error) return toast.error(t.saveError)
    toast.success(t.settingsSaved)
    router.refresh()
  }

  async function savePassage(id: string) {
    const content = draft.trim()
    if (!content) return
    // Theatre cards: the content is my lines, one per line, also kept in
    // the dialogue. Both must stay in step, so the line count is fixed.
    const current = items.find((p) => p.id === id)
    let dialogue = current?.dialogue ?? null
    if (dialogue) {
      const lines = content.split("\n").map((l) => l.trim()).filter(Boolean)
      const mine = dialogue.filter((d) => d.mine).length
      if (lines.length !== mine) return toast.error(t.editLinesCount.replace("{n}", String(mine)))
      let k = 0
      dialogue = dialogue.map((d) => (d.mine ? { ...d, text: lines[k++] } : d))
    }
    const { error } = await createClient().from("text_passages").update(dialogue ? { content, dialogue } : { content }).eq("id", id)
    if (error) return toast.error(t.saveError)
    setItems((xs) => xs.map((p) => (p.id === id ? { ...p, content, dialogue } : p)))
    setEditing(null)
    toast.success(t.passageSaved)
  }

  return (
    <div className="space-y-8">
      <form onSubmit={save} className="space-y-4 rounded-2xl border border-border bg-white p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <div className="space-y-1.5">
            <Label htmlFor="ts-title">{t.formTitle}</Label>
            <Input id="ts-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ts-date">{t.formDate}</Label>
            <Input id="ts-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        {isTheatre ? (
          <p className="text-sm text-muted-foreground">{t.settingsRoleNote.replace("{role}", text.character ?? "—")}</p>
        ) : (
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
        )}
        <div className="flex justify-end">
          <Button type="submit" disabled={saving || !title.trim()}>
            {t.settingsSave}
          </Button>
        </div>
      </form>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">{t.editPassages}</h2>
          <p className="text-sm text-muted-foreground">{t.editPassagesHint}</p>
        </div>
        <ol className="space-y-2">
          {items.map((p) => (
            <li key={p.id} className="rounded-xl border border-border bg-white p-3">
              {editing === p.id ? (
                <div className="space-y-2">
                  <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} className="min-h-[100px] text-base" autoFocus />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)}>
                      {t.cancel}
                    </Button>
                    <Button type="button" size="sm" disabled={!draft.trim()} onClick={() => savePassage(p.id)}>
                      {t.settingsSave}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 w-6 shrink-0 text-right text-xs font-semibold text-muted-foreground tabular-nums">{p.position + 1}</span>
                  <p className="min-w-0 flex-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">{p.content}</p>
                  <button
                    type="button"
                    aria-label={t.edit}
                    onClick={() => {
                      setEditing(p.id)
                      setDraft(p.content)
                    }}
                    className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
