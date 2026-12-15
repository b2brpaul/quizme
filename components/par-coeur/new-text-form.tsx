"use client"

import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Camera, FileText, Loader2 } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/components/i18n/locale-provider"
import { ScriptReview } from "@/components/par-coeur/script-review"
import {
  buildTheatreSequences,
  listCharacters,
  parseScript,
  scriptToText,
  splitPassages,
  type ScriptLine,
} from "@/lib/par-coeur"
import type { TextKind } from "@/types"

const KINDS: TextKind[] = ["theatre", "speech", "oral", "pitch", "other"]
const MAX_PASSAGES = 800
const MAX_IMAGES = 8
const SCAN_PAGE_LIMIT = 150
const SCAN_BATCH = 6
const SCAN_BATCH_BYTES = 3_500_000
const SCAN_PARALLEL = 3

/** Group page images into requests: at most SCAN_BATCH pages and ~3.5 MB each. */
function batchPages(pages: Blob[]): { blobs: Blob[]; first: number }[] {
  const out: { blobs: Blob[]; first: number }[] = []
  let cur: Blob[] = []
  let size = 0
  let first = 0
  pages.forEach((p, i) => {
    if (cur.length && (cur.length >= SCAN_BATCH || size + p.size > SCAN_BATCH_BYTES)) {
      out.push({ blobs: cur, first })
      cur = []
      size = 0
    }
    if (!cur.length) first = i
    cur.push(p)
    size += p.size
  })
  if (cur.length) out.push({ blobs: cur, first })
  return out
}

type ExtractError = "too_large" | "too_many_files" | "unsupported_type" | "quota_exceeded" | "nothing_found" | "too_long" | "generic"
type Extracted = { title: string; text: string; lines: ScriptLine[] }

/** Downscale a photo to keep uploads small (and the AI bill tiny). */
async function compressImage(file: Blob): Promise<Blob> {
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
  /** Lines corrected by hand or by the AI; null = parsed from the text. */
  const [editedLines, setEditedLines] = useState<ScriptLine[] | null>(null)
  const [character, setCharacter] = useState<string | null>(null)
  const [step, setStep] = useState<"text" | "lines">("text")
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const photoInput = useRef<HTMLInputElement>(null)
  const pdfInput = useRef<HTMLInputElement>(null)

  const isTheatre = kind === "theatre"
  const parsed = useMemo(() => (isTheatre ? parseScript(content) : []), [isTheatre, content])
  const script = editedLines ?? parsed
  const characters = useMemo(() => listCharacters(script), [script])
  const role = character && characters.includes(character) ? character : null

  const passageCount = useMemo(() => {
    if (isTheatre) return role ? buildTheatreSequences(script, role).length : 0
    return splitPassages(content).length
  }, [isTheatre, role, script, content])
  const tooLong = passageCount > MAX_PASSAGES
  const today = new Date().toISOString().slice(0, 10)

  function setText(text: string) {
    setContent(text)
    setEditedLines(null)
  }

  async function extract(files: Blob[], names: string[], text?: string): Promise<Extracted> {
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
    return json as Extracted
  }

  function showError(e: unknown) {
    const code = (e instanceof Error ? e.message : "generic") as ExtractError
    toast.error(t.extractErrors[code] ?? t.extractErrors.generic)
  }

  /** Several AI results (pages, batches, chunks) merged in order. */
  function merge(results: Extracted[]): Extracted {
    return {
      title: results.find((r) => r.title)?.title ?? "",
      text: results.map((r) => r.text).filter(Boolean).join("\n\n"),
      lines: results.flatMap((r) => r.lines),
    }
  }

  function applyResult(r: Extracted) {
    if (!title.trim() && r.title) setTitle(r.title.slice(0, 200))
    if (r.lines.length > 0) {
      setContent(scriptToText(r.lines))
      setEditedLines(r.lines)
      const top = listCharacters(r.lines)[0]
      if (top && !character) setCharacter(top)
      setStep("lines")
    } else {
      setText(content.trim() ? `${content.trim()}\n\n${r.text}` : r.text)
      if (isTheatre) setStep("lines")
    }
  }

  async function onPhotos(list: FileList | null) {
    if (!list || list.length === 0) return
    const files = Array.from(list)
    if (files.length > MAX_IMAGES) return toast.error(t.extractErrors.too_many_files)
    setBusy(t.reading)
    try {
      const blobs = await Promise.all(files.map(compressImage))
      applyResult(await extract(blobs, files.map((_, i) => `page-${i + 1}.jpg`)))
      toast.success(t.extracted)
    } catch (e) {
      showError(e)
    } finally {
      setBusy(null)
      if (photoInput.current) photoInput.current.value = ""
    }
  }

  async function onPdf(list: FileList | null) {
    const file = list?.[0]
    if (!file) return
    try {
      const { extractPdfText, renderPdfPages } = await import("@/lib/pdf-text")
      setBusy(t.readingPdf.replace("{i}", "0").replace("{n}", "…"))
      const pdf = await extractPdfText(file, (i, n) => setBusy(t.readingPdf.replace("{i}", String(i)).replace("{n}", String(n))))
      if (!pdf.scanned) {
        // Text PDF: read locally, exact and free. Structure it right away for a play.
        if (!title.trim()) setTitle(file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").slice(0, 200))
        setText(pdf.text)
        const skipped = pdf.imagePages.filter((p) => p > 1).length
        setInfo(t.pdfInfo.replace("{p}", String(pdf.pages)) + (skipped ? ` ${t.pdfImagePages.replace("{n}", String(skipped))}` : ""))
        if (isTheatre) {
          const top = listCharacters(parseScript(pdf.text))[0]
          if (top && !character) setCharacter(top)
          setStep("lines")
        }
        return
      }
      // Scanned PDF: pages as images, read by the AI a few pages at a time,
      // several requests in parallel, results kept in page order.
      const count = Math.min(pdf.pages, SCAN_PAGE_LIMIT)
      const pages = await renderPdfPages(
        file,
        Array.from({ length: count }, (_, i) => i + 1),
        (i, n) => setBusy(t.renderingScan.replace("{i}", String(i)).replace("{n}", String(n))),
      )
      if (pdf.pages > SCAN_PAGE_LIMIT) setInfo(t.scanLimit.replace("{n}", String(SCAN_PAGE_LIMIT)))
      const batches = batchPages(pages)
      const results: Extracted[] = new Array(batches.length)
      let next = 0
      let read = 0
      setBusy(t.readingScan.replace("{i}", "0").replace("{n}", String(pages.length)))
      const worker = async () => {
        while (next < batches.length) {
          const k = next++
          const { blobs, first } = batches[k]
          results[k] = await extract(blobs, blobs.map((_, j) => `page-${first + j + 1}.jpg`))
          read += blobs.length
          setBusy(t.readingScan.replace("{i}", String(read)).replace("{n}", String(pages.length)))
        }
      }
      await Promise.all(Array.from({ length: Math.min(SCAN_PARALLEL, batches.length) }, worker))
      applyResult(merge(results))
      toast.success(t.extracted)
    } catch (e) {
      showError(e)
    } finally {
      setBusy(null)
      if (pdfInput.current) pdfInput.current.value = ""
    }
  }

  async function aiStructure() {
    if (!content.trim()) return
    try {
      const { chunkText } = await import("@/lib/pdf-text")
      const chunks = chunkText(content, 10_000)
      const results: Extracted[] = []
      for (let i = 0; i < chunks.length; i++) {
        setBusy(t.aiChunks.replace("{i}", String(i + 1)).replace("{n}", String(chunks.length)))
        results.push(await extract([], [], chunks[i]))
      }
      const merged = merge(results)
      if (merged.lines.length > 0) {
        setEditedLines(merged.lines)
        const top = listCharacters(merged.lines)[0]
        if (top && !role) setCharacter(top)
      }
    } catch (e) {
      showError(e)
    } finally {
      setBusy(null)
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
        ? buildTheatreSequences(script, role!)
        : splitPassages(content).map((p) => ({ content: p, cue: null, cue_speaker: null, dialogue: null }))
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
      router.push(`/dashboard/par-coeur/${text.id}/keep`)
    } catch {
      toast.error(t.createError)
      setLoading(false)
    }
  }

  const sourceButtons = (
    <div className="flex gap-2">
      <input ref={photoInput} type="file" accept="image/*" multiple hidden onChange={(e) => onPhotos(e.target.files)} />
      <input ref={pdfInput} type="file" accept="application/pdf" hidden onChange={(e) => onPdf(e.target.files)} />
      <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={!!busy} onClick={() => photoInput.current?.click()}>
        <Camera className="h-4 w-4" />
        {t.addPhotos}
      </Button>
      <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={!!busy} onClick={() => pdfInput.current?.click()}>
        <FileText className="h-4 w-4" />
        {t.addPdf}
      </Button>
    </div>
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-border bg-white p-5 sm:p-6 shadow-sm">
      <div className="space-y-1.5">
        <Label>{t.formKind}</Label>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setKind(k)
                setStep("text")
              }}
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

      {isTheatre && content.trim() && (
        <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-sm font-semibold">
          {(["text", "lines"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStep(s)}
              className={`flex-1 rounded-md px-3 py-1.5 transition ${step === s ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500"}`}
            >
              {s === "text" ? t.stepText : t.stepLines}
            </button>
          ))}
        </div>
      )}

      {busy && (
        <div className="flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700">
          <Loader2 className="h-4 w-4 animate-spin" />
          {busy}
        </div>
      )}
      {info && !busy && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{info}</p>}

      {(!isTheatre || step === "text" || !content.trim()) && (
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <Label htmlFor="pc-text">{t.formText}</Label>
            {sourceButtons}
          </div>
          <p className="text-xs text-muted-foreground">{t.sourceHint}</p>
          <Textarea
            id="pc-text"
            value={content}
            onChange={(e) => setText(e.target.value)}
            placeholder={isTheatre ? t.theatrePlaceholder : t.formTextPlaceholder}
            className="min-h-[220px] text-base leading-relaxed"
            disabled={!!busy}
            required
          />
          {!isTheatre && passageCount > 0 && (
            <p className={`text-sm ${tooLong ? "text-rose-600" : "text-muted-foreground"}`}>
              {tooLong
                ? t.formTooLong.replace("{n}", String(MAX_PASSAGES))
                : t.formPassages.replace("{n}", String(passageCount))}
            </p>
          )}
          {isTheatre && content.trim() && (
            <div className="flex justify-end">
              <Button type="button" variant="secondary" onClick={() => setStep("lines")}>
                {t.stepLines} →
              </Button>
            </div>
          )}
        </div>
      )}

      {isTheatre && content.trim() && step === "lines" && (
        <ScriptReview
          lines={script}
          onChange={setEditedLines}
          role={role}
          onRole={setCharacter}
          onAi={aiStructure}
          aiBusy={!!busy}
        />
      )}

      {isTheatre && role && tooLong && (
        <p className="text-sm text-rose-600">{t.formTooLong.replace("{n}", String(MAX_PASSAGES))}</p>
      )}

      <div className="flex justify-end">
        <Button
          type="submit"
          size="lg"
          disabled={loading || !!busy || !title.trim() || passageCount === 0 || tooLong || (isTheatre && !role)}
        >
          {loading ? t.formCreating : t.formSubmit}
        </Button>
      </div>
    </form>
  )
}
