"use client"

import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Camera, FileText, Loader2, Sparkles } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/components/i18n/locale-provider"
import {
  buildTheatrePassages,
  listCharacters,
  parseScript,
  scriptToText,
  splitPassages,
  type ScriptLine,
} from "@/lib/par-coeur"
import type { TextKind } from "@/types"

const KINDS: TextKind[] = ["theatre", "speech", "oral", "pitch", "other"]
const MAX_PASSAGES = 300
const MAX_IMAGES = 8
const MAX_PDF_BYTES = 4_000_000

type ExtractError = "too_large" | "too_many_files" | "unsupported_type" | "quota_exceeded" | "nothing_found" | "too_long" | "generic"

/** Downscale a photo to keep uploads small (and the AI bill tiny). */
async function compressImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82))
    return blob ?? file
  } catch {
    return file
  }
}

export function NewTextForm() {
  const { dict } = useI18n()
  const t = dict.parCoeur
  const router = useRouter()
  const [title, setTitle] = useState("")
  const [kind, setKind] = useState<TextKind>("speech")
  const [date, setDate] = useState("")
  const [content, setContent] = useState("")
  const [character, setCharacter] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [reading, setReading] = useState<null | "file" | "roles">(null)
  const photoInput = useRef<HTMLInputElement>(null)
  const pdfInput = useRef<HTMLInputElement>(null)

  const isTheatre = kind === "theatre"
  const script: ScriptLine[] = useMemo(() => (isTheatre ? parseScript(content) : []), [isTheatre, content])
  const characters = useMemo(() => listCharacters(script), [script])
  const role = character && characters.includes(character) ? character : null

  const passageCount = useMemo(() => {
    if (isTheatre) return role ? buildTheatrePassages(script, role).length : 0
    return splitPassages(content).length
  }, [isTheatre, role, script, content])
  const tooLong = passageCount > MAX_PASSAGES
  const today = new Date().toISOString().slice(0, 10)

  async function extract(files: Blob[], names: string[], text?: string) {
    const body = new FormData()
    files.forEach((f, i) => body.append("files", f, names[i]))
    if (text) body.append("text", text)
    body.append("theatre", isTheatre ? "1" : "0")
    const res = await fetch("/api/par-coeur/extract", { method: "POST", body })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      const code = (json.error as ExtractError) ?? "generic"
      throw new Error(code in t.extractErrors ? code : "generic")
    }
    return json as { title: string; text: string; lines: ScriptLine[] }
  }

  function applyResult(r: { title: string; text: string; lines: ScriptLine[] }, replace: boolean) {
    const extracted = r.lines.length > 0 ? scriptToText(r.lines) : r.text
    setContent((c) => (replace || !c.trim() ? extracted : `${c.trim()}\n\n${extracted}`))
    if (!title.trim() && r.title) setTitle(r.title.slice(0, 200))
    if (r.lines.length > 0) {
      const top = listCharacters(r.lines)[0]
      if (top && !character) setCharacter(top)
    }
  }

  async function onFiles(list: FileList | null, type: "photo" | "pdf") {
    if (!list || list.length === 0) return
    const files = Array.from(list)
    if (type === "photo" && files.length > MAX_IMAGES) return toast.error(t.extractErrors.too_many_files)
    if (type === "pdf" && files[0].size > MAX_PDF_BYTES) return toast.error(t.extractErrors.too_large)
    setReading("file")
    try {
      const blobs = type === "photo" ? await Promise.all(files.map(compressImage)) : [files[0]]
      const names = type === "photo" ? files.map((_, i) => `page-${i + 1}.jpg`) : [files[0].name]
      applyResult(await extract(blobs, names), false)
      toast.success(t.extracted)
    } catch (e) {
      const code = (e instanceof Error ? e.message : "generic") as ExtractError
      toast.error(t.extractErrors[code] ?? t.extractErrors.generic)
    } finally {
      setReading(null)
      if (photoInput.current) photoInput.current.value = ""
      if (pdfInput.current) pdfInput.current.value = ""
    }
  }

  async function detectRoles() {
    if (!content.trim()) return
    setReading("roles")
    try {
      applyResult(await extract([], [], content), true)
    } catch (e) {
      const code = (e instanceof Error ? e.message : "generic") as ExtractError
      toast.error(t.extractErrors[code] ?? t.extractErrors.generic)
    } finally {
      setReading(null)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || passageCount === 0 || tooLong) return
    if (isTheatre && !role) return toast.error(t.pickRoleFirst)
    setLoading(true)
    const supabase = createClient()
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("not signed in")
      const rows = isTheatre
        ? buildTheatrePassages(script, role!)
        : splitPassages(content).map((p) => ({ content: p, cue: null, cue_speaker: null }))
      const { data: text, error } = await supabase
        .from("texts")
        .insert({
          user_id: user.id,
          title: title.trim(),
          kind,
          target_date: date || null,
          character: isTheatre ? role : null,
          script: isTheatre ? script : null,
        })
        .select("id")
        .single()
      if (error || !text) throw error ?? new Error("insert failed")
      const { error: pErr } = await supabase
        .from("text_passages")
        .insert(rows.map((p, i) => ({ text_id: text.id, user_id: user.id, position: i, ...p })))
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
        <div className="flex flex-wrap items-end justify-between gap-2">
          <Label htmlFor="pc-text">{t.formText}</Label>
          <div className="flex gap-2">
            <input
              ref={photoInput}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => onFiles(e.target.files, "photo")}
            />
            <input
              ref={pdfInput}
              type="file"
              accept="application/pdf"
              hidden
              onChange={(e) => onFiles(e.target.files, "pdf")}
            />
            <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={!!reading} onClick={() => photoInput.current?.click()}>
              <Camera className="h-4 w-4" />
              {t.addPhotos}
            </Button>
            <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={!!reading} onClick={() => pdfInput.current?.click()}>
              <FileText className="h-4 w-4" />
              {t.addPdf}
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">{t.sourceHint}</p>
        <div className="relative">
          <Textarea
            id="pc-text"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={isTheatre ? t.theatrePlaceholder : t.formTextPlaceholder}
            className="min-h-[220px] text-base leading-relaxed"
            disabled={!!reading}
            required
          />
          {reading && (
            <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-md bg-white/80 text-sm font-medium text-indigo-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              {reading === "file" ? t.reading : t.detecting}
            </div>
          )}
        </div>
        {!isTheatre && passageCount > 0 && (
          <p className={`text-sm ${tooLong ? "text-rose-600" : "text-muted-foreground"}`}>
            {tooLong
              ? t.formTooLong.replace("{n}", String(MAX_PASSAGES))
              : t.formPassages.replace("{n}", String(passageCount))}
          </p>
        )}
      </div>

      {isTheatre && content.trim() && (
        <div className="space-y-2 rounded-xl bg-indigo-50/60 p-4">
          {characters.length > 0 ? (
            <>
              <Label>{t.pickRole}</Label>
              <div className="flex flex-wrap gap-2">
                {characters.map((c) => {
                  const n = script.filter((l) => l.speaker === c).length
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCharacter(c)}
                      className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                        role === c ? "border-indigo-600 bg-indigo-600 text-white" : "border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50"
                      }`}
                    >
                      {c} <span className="font-normal opacity-75">· {n === 1 ? t.roleLine : t.roleLines.replace("{n}", String(n))}</span>
                    </button>
                  )
                })}
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-600">{t.noRoles}</p>
          )}
          <Button type="button" variant="ghost" size="sm" className="gap-1.5 text-indigo-700" disabled={!!reading} onClick={detectRoles}>
            <Sparkles className="h-4 w-4" />
            {t.detectRoles}
          </Button>
          {role && passageCount > 0 && (
            <p className={`text-sm ${tooLong ? "text-rose-600" : "text-muted-foreground"}`}>
              {tooLong
                ? t.formTooLong.replace("{n}", String(MAX_PASSAGES))
                : t.formPassages.replace("{n}", String(passageCount))}
            </p>
          )}
        </div>
      )}

      <div className="flex justify-end">
        <Button
          type="submit"
          size="lg"
          disabled={loading || !!reading || !title.trim() || passageCount === 0 || tooLong || (isTheatre && !role)}
        >
          {loading ? t.formCreating : t.formSubmit}
        </Button>
      </div>
    </form>
  )
}
