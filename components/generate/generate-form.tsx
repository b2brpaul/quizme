"use client"

import { useState } from "react"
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
import { Folder } from "@/types"
import { Wand2, Loader2, Trash2 } from "lucide-react"

interface GeneratedCard {
  question: string
  answer: string
}

export function GenerateForm({ folders }: { folders: Folder[] }) {
  const [sourceText, setSourceText] = useState("")
  const [count, setCount] = useState(10)
  const [folderId, setFolderId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [cards, setCards] = useState<GeneratedCard[] | null>(null)
  const [remaining, setRemaining] = useState<number | null>(null)
  const router = useRouter()
  const supabase = createClient()

  async function handleGenerate() {
    if (sourceText.trim().length < 100 || loading) return
    setLoading(true)
    setCards(null)
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_text: sourceText.trim(), count }),
      })

      const data = await response.json()

      if (response.status === 429) {
        toast.error(data.message ?? "Generation limit reached.")
        return
      }
      if (response.status === 503) {
        toast.error("AI generation is unavailable right now. Try again later.")
        return
      }
      if (!response.ok) {
        toast.error(data.message ?? "Generation failed. Try again.")
        return
      }

      setCards(data.cards as GeneratedCard[])
      setRemaining(data.generations_remaining_month ?? null)
      toast.success(`${(data.cards as GeneratedCard[]).length} cards generated — review and edit them below.`)
    } catch {
      toast.error("Generation failed. Check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }

  async function handleSave() {
    if (!cards || cards.length === 0 || saving) return
    const valid = cards.filter((c) => c.question.trim() && c.answer.trim())
    if (valid.length === 0) {
      toast.error("Every card needs at least a question and an answer.")
      return
    }

    setSaving(true)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error("Not authenticated")

      const { error } = await supabase.from("cards").insert(
        valid.map((c) => ({
          question: c.question.trim(),
          answer: c.answer.trim(),
          folder_id: folderId,
          user_id: user.id,
          leitner_box: 0,
          next_review_at: new Date().toISOString(),
        }))
      )
      if (error) throw error

      toast.success(`${valid.length} cards added to your deck.`)
      router.push("/dashboard/knowledge")
      router.refresh()
    } catch (err) {
      const message = err instanceof Error ? err.message : ""
      if (message.includes("free_card_limit_reached")) {
        toast.error("Free plan is limited to 100 cards. Delete or archive some cards first.")
      } else {
        toast.error("Could not save the cards. Try again.")
      }
    } finally {
      setSaving(false)
    }
  }

  function updateCard(index: number, field: "question" | "answer", value: string) {
    setCards((prev) =>
      prev ? prev.map((c, i) => (i === index ? { ...c, [field]: value } : c)) : prev
    )
  }

  function removeCard(index: number) {
    setCards((prev) => (prev ? prev.filter((_, i) => i !== index) : prev))
  }

  const charCount = sourceText.trim().length

  return (
    <div className="space-y-6">
      {/* Source text */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="source">Your notes / study text *</Label>
          <Textarea
            id="source"
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Paste your course notes, a chapter summary, definitions, a transcript…"
            rows={10}
          />
          <p className="text-xs text-muted-foreground">
            {charCount < 100
              ? `${100 - charCount} more characters to start generating`
              : `${charCount} characters (max 12 000)`}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <div className="space-y-2 w-full sm:w-40">
            <Label>Cards to generate</Label>
            <Select value={String(count)} onValueChange={(v) => setCount(Number(v))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[5, 10, 15, 20].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n} cards
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2 flex-1">
            <Label>Destination folder</Label>
            <Select
              value={folderId ?? "none"}
              onValueChange={(v) => setFolderId(v === "none" ? null : v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="No folder" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No folder</SelectItem>
                {folders.map((folder) => (
                  <SelectItem key={folder.id} value={folder.id}>
                    {folder.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button
          onClick={handleGenerate}
          disabled={loading || charCount < 100}
          className="w-full gap-2"
          size="lg"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />Generating…
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4" />Generate flashcards
            </>
          )}
        </Button>
        {remaining !== null && (
          <p className="text-xs text-muted-foreground">
            {remaining} generation{remaining === 1 ? "" : "s"} left this month.
          </p>
        )}
      </div>

      {/* Generated cards (editable) */}
      {cards && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              {cards.length} card{cards.length === 1 ? "" : "s"} to review
            </h2>
            <Button onClick={handleSave} disabled={saving} className="gap-2">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />Saving…
                </>
              ) : (
                "Add to my deck"
              )}
            </Button>
          </div>

          {cards.map((card, i) => (
            <div
              key={i}
              className="rounded-xl border border-border bg-card p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Card {i + 1}
                </span>
                <button
                  onClick={() => removeCard(i)}
                  className="text-muted-foreground hover:text-red-600 transition-colors"
                  aria-label="Remove card"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Question</Label>
                  <Textarea
                    value={card.question}
                    onChange={(e) => updateCard(i, "question", e.target.value)}
                    rows={2}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Answer</Label>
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
