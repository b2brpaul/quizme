"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { Card, Folder } from "@/types"
import { useI18n } from "@/components/i18n/locale-provider"

interface CardFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  card?: Card | null
  folders: Folder[]
  defaultFolderId?: string | null
  onSuccess: () => void
}

export function CardForm({
  open,
  onOpenChange,
  card,
  folders,
  defaultFolderId,
  onSuccess,
}: CardFormProps) {
  const [question, setQuestion] = useState("")
  const [answer, setAnswer] = useState("")
  const [folderId, setFolderId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const { dict } = useI18n()

  useEffect(() => {
    if (open) {
      setQuestion(card?.question ?? "")
      setAnswer(card?.answer ?? "")
      setFolderId(card?.folder_id ?? defaultFolderId ?? null)
    }
  }, [open, card, defaultFolderId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!question.trim() || !answer.trim()) return

    setLoading(true)
    try {
      if (card) {
        const { error } = await supabase
          .from("cards")
          .update({
            question: question.trim(),
            answer: answer.trim(),
            folder_id: folderId,
            updated_at: new Date().toISOString(),
          })
          .eq("id", card.id)
        if (error) throw error
        toast.success(dict.knowledge.cardUpdated)
      } else {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (!user) throw new Error("Not authenticated")

        const { error } = await supabase.from("cards").insert({
          question: question.trim(),
          answer: answer.trim(),
          folder_id: folderId,
          user_id: user.id,
          leitner_box: 0,
          next_review_at: new Date().toISOString(),
        })
        if (error) throw error
        toast.success(dict.knowledge.cardCreated)
      }
      onSuccess()
      onOpenChange(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : ""
      if (message.includes("free_card_limit_reached")) {
        toast.error(dict.knowledge.freeLimitReached)
      } else {
        toast.error(dict.knowledge.somethingWrong)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex flex-col max-h-[90dvh] sm:max-w-lg gap-0 p-0">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0">
          <DialogTitle>{card ? dict.knowledge.editCardTitle : dict.knowledge.newCardTitle}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-6 space-y-4 pb-2">
            <div className="space-y-2">
              <Label htmlFor="question">{dict.knowledge.questionLabel}</Label>
              <Textarea
                id="question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={dict.knowledge.questionPlaceholder}
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="answer">{dict.knowledge.answerLabel}</Label>
              <Textarea
                id="answer"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder={dict.knowledge.answerPlaceholder}
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>{dict.knowledge.folderLabel}</Label>
              <Select
                value={folderId ?? "none"}
                onValueChange={(v) => setFolderId(v === "none" ? null : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder={dict.knowledge.noFolder} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{dict.knowledge.noFolder}</SelectItem>
                  {folders.map((folder) => (
                    <SelectItem key={folder.id} value={folder.id}>
                      {folder.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Mini flip preview */}
            {(question || answer) && (
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-xs font-medium text-muted-foreground mb-2">
                  {dict.knowledge.preview}
                </p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="bg-background rounded-md p-2 border border-border">
                    <p className="text-xs text-muted-foreground mb-1">{dict.knowledge.question}</p>
                    <p className="line-clamp-2">{question || "—"}</p>
                  </div>
                  <div className="bg-indigo-50 rounded-md p-2 border border-indigo-200">
                    <p className="text-xs text-indigo-500 mb-1">{dict.knowledge.answer}</p>
                    <p className="line-clamp-2 text-indigo-900">
                      {answer || "—"}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="px-6 py-4 border-t shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {dict.knowledge.cancel}
            </Button>
            <Button
              type="submit"
              disabled={loading || !question.trim() || !answer.trim()}
            >
              {loading ? dict.knowledge.saving : card ? dict.knowledge.saveChanges : dict.knowledge.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
