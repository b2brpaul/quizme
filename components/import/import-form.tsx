"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { FileUp, Loader2, Trash2, Upload } from "lucide-react"
import {
  MAX_IMPORT_BYTES,
  ParsedCard,
  parseImportText,
} from "@/lib/import-export"
import { useI18n } from "@/components/i18n/locale-provider"

interface ImportableCard extends ParsedCard {
  keep: boolean
}

const FREE_CARD_LIMIT = 100
const INSERT_CHUNK = 100
const PREVIEW_LIMIT = 100

export function ImportForm({
  folders,
  plan,
  currentCardCount,
}: {
  folders: { id: string; name: string }[]
  plan: string
  currentCardCount: number
}) {
  const [rawText, setRawText] = useState("")
  const [fileName, setFileName] = useState<string | null>(null)
  const [cards, setCards] = useState<ImportableCard[] | null>(null)
  const [format, setFormat] = useState<string>("")
  const [folderId, setFolderId] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const supabase = createClient()
  const { dict } = useI18n()

  const capacity =
    plan === "free" ? Math.max(0, FREE_CARD_LIMIT - currentCardCount) : null
  const keptCount = cards ? cards.filter((c) => c.keep).length : 0

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > MAX_IMPORT_BYTES) {
      toast.error(dict.importForm.fileTooLarge)
      return
    }
    const text = await file.text()
    setRawText(text)
    setFileName(file.name)
    parseNow(text, file.name)
  }

  function parseNow(text: string, name: string | null) {
    if (!text.trim()) return

    if (capacity === 0) {
      toast.error(dict.importForm.freeLimitFull.replace("{limit}", String(FREE_CARD_LIMIT)).replace("{used}", String(currentCardCount)))
      return
    }

    const result = parseImportText(text, name ?? undefined)

    if (result.cards.length === 0) {
      setCards(null)
      toast.error(dict.importForm.noCards)
      return
    }

    let list = result.cards
    if (capacity !== null && list.length > capacity) {
      list = list.slice(0, capacity)
      toast.warning(dict.importForm.freeLimitTruncated.replace("{limit}", String(FREE_CARD_LIMIT)).replace("{n}", String(capacity)))
    }

    setCards(list.map((c) => ({ ...c, keep: true })))
    setFormat(result.format)
    if (result.skipped > 0) {
      toast.info(dict.importForm.skipped.replace("{n}", String(result.skipped)))
    }
  }

  async function handleImport() {
    if (!cards || cards.length === 0 || importing) return
    const valid = cards
      .filter((c) => c.keep && c.question.trim() && c.answer.trim())
    if (valid.length === 0) {
      toast.error(dict.importForm.needBoth)
      return
    }

    setImporting(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      let inserted = 0
      for (let i = 0; i < valid.length; i += INSERT_CHUNK) {
        const chunk = valid.slice(i, i + INSERT_CHUNK).map((c) => ({
          question: c.question.trim(),
          answer: c.answer.trim(),
          folder_id: folderId,
          user_id: user.id,
          leitner_box: 0,
          next_review_at: new Date().toISOString(),
        }))
        const { error } = await supabase.from("cards").insert(chunk)
        if (error) {
          if (String(error.message).includes("free_card_limit_reached")) {
            throw new Error("free_card_limit_reached:" + inserted)
          }
          throw error
        }
        inserted += chunk.length
      }

      toast.success(dict.importForm.importedToast.replace("{n}", String(inserted)))
      router.push("/dashboard/knowledge")
      router.refresh()
    } catch (err) {
      const message = err instanceof Error ? err.message : ""
      if (message.startsWith("free_card_limit_reached")) {
        const done = message.split(":")[1] ?? "0"
        toast.error(dict.importForm.limitReached.replace("{done}", done))
        router.refresh()
      } else {
        toast.error(dict.importForm.importFailed)
      }
    } finally {
      setImporting(false)
    }
  }

  function updateCard(index: number, field: "question" | "answer", value: string) {
    setCards((prev) =>
      prev ? prev.map((c, i) => (i === index ? { ...c, [field]: value } : c)) : prev
    )
  }

  function toggleKeep(index: number) {
    setCards((prev) =>
      prev ? prev.map((c, i) => (i === index ? { ...c, keep: !c.keep } : c)) : prev
    )
  }

  function discardUnchecked() {
    setCards((prev) => (prev ? prev.filter((c) => c.keep) : prev))
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">{dict.importForm.importTitle}</h2>
          <p className="text-xs text-muted-foreground">
            {dict.importForm.privacyNote}
          </p>
        </div>

        <div className="space-y-2">
          <Label>{dict.importForm.fromFile}</Label>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.tsv,.csv,.md"
            onChange={handleFile}
            className="hidden"
          />
          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={() => fileRef.current?.click()}
          >
            <FileUp className="h-4 w-4" />
            {fileName ?? dict.importForm.chooseFile}
          </Button>
        </div>

        <div className="space-y-2">
          <Label htmlFor="paste">{dict.importForm.orPaste}</Label>
          <Textarea
            id="paste"
            rows={5}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value)
              setFileName(null)
            }}
            placeholder={
              "Quelle est la capitale de la France ?\tParis\nQue signifie RGPD ?\tRèglement général sur la protection des données"
            }
          />
          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={() => parseNow(rawText, fileName)}
            disabled={!rawText.trim()}
          >
            <Upload className="h-4 w-4" />
            {dict.importForm.parse}
          </Button>
        </div>

        <div className="space-y-2">
          <Label>{dict.importForm.folderLabel}</Label>
          <Select
            value={folderId ?? "none"}
            onValueChange={(v) => setFolderId(v === "none" ? null : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder={dict.importForm.noFolder} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{dict.importForm.noFolder}</SelectItem>
              {folders.map((folder) => (
                <SelectItem key={folder.id} value={folder.id}>
                  {folder.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {capacity !== null && (
          <p
            className={
              "text-xs " + (capacity === 0 ? "text-red-500" : "text-muted-foreground")
            }
          >
            {dict.importForm.capacityLine.replace("{used}", String(currentCardCount)).replace("{limit}", String(FREE_CARD_LIMIT)).replace("{n}", String(capacity))}
          </p>
        )}
      </div>

      {cards && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">
              {dict.importForm.kept.replace("{kept}", String(keptCount)).replace("{total}", String(cards.length)).replace("{format}", format)}
            </h2>
            <div className="flex items-center gap-2">
              {cards.some((c) => !c.keep) && (
                <Button
                  variant="outline"
                  onClick={discardUnchecked}
                  className="gap-2 text-red-600 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                  {dict.importForm.deleteUnchecked.replace("{n}", String(cards.filter((c) => !c.keep).length))}
                </Button>
              )}
              <Button
                onClick={handleImport}
                disabled={importing || keptCount === 0}
                className="gap-2"
              >
                {importing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {dict.importForm.importing}
                  </>
                ) : (
                  dict.importForm.importBtn.replace("{n}", String(keptCount))
                )}
              </Button>
            </div>
          </div>

          {cards.length > PREVIEW_LIMIT && (
            <p className="text-xs text-muted-foreground">
              {dict.importForm.previewNote.replace("{preview}", String(PREVIEW_LIMIT)).replace("{total}", String(cards.length))}
            </p>
          )}

          {cards.slice(0, PREVIEW_LIMIT).map((card, i) => (
            <div
              key={i}
              className={
                "rounded-xl border bg-card p-4 space-y-3 transition-opacity " +
                (card.keep ? "border-border" : "border-red-200 opacity-50")
              }
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  {dict.importForm.cardN.replace("{n}", String(i + 1))}
                </span>
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={card.keep}
                    onChange={() => toggleKeep(i)}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  {dict.importForm.keep}
                </label>
              </div>
              <div className="grid gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">{dict.importForm.question}</Label>
                  <Textarea
                    value={card.question}
                    onChange={(e) => updateCard(i, "question", e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{dict.importForm.answer}</Label>
                  <Textarea
                    value={card.answer}
                    onChange={(e) => updateCard(i, "answer", e.target.value)}
                    rows={2}
                    className="bg-indigo-50 border-indigo-100"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
