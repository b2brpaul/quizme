"use client"

import { useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/types"
import { Button } from "@/components/ui/button"
import { RotateCcw, Trash2, Archive } from "lucide-react"
import { toast } from "sonner"
import { formatRelativeDate } from "@/lib/utils"
import { getBoxColor as getBoxColorUtil, getBoxLabel as getBoxLabelUtil } from "@/lib/leitner"
import { cn } from "@/lib/utils"
import { useI18n } from "@/components/i18n/locale-provider"

interface ArchivedCardListProps {
  initialCards: Card[]
}

export function ArchivedCardList({ initialCards }: ArchivedCardListProps) {
  const [cards, setCards] = useState<Card[]>(initialCards)
  const supabase = createClient()
  const { dict, locale } = useI18n()

  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from("cards")
      .select("*, folder:folders(id, name, user_id, parent_folder_id, created_at, updated_at)")
      .not("archived_at", "is", null)
      .order("archived_at", { ascending: false })
    if (data) setCards(data as Card[])
  }, [supabase])

  async function handleRestore(card: Card) {
    const { error } = await supabase
      .from("cards")
      .update({ archived_at: null, updated_at: new Date().toISOString() })
      .eq("id", card.id)
    if (error) {
      toast.error(dict.knowledge.failedRestore)
      return
    }
    toast.success(dict.knowledge.cardRestored)
    refresh()
  }

  async function handleDelete(card: Card) {
    if (!confirm(dict.knowledge.confirmDeleteCard)) return
    const { error } = await supabase.from("cards").delete().eq("id", card.id)
    if (error) {
      toast.error(dict.knowledge.failedDelete)
      return
    }
    toast.success(dict.knowledge.cardDeleted)
    refresh()
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Archive className="h-5 w-5 text-amber-500" />
          {dict.knowledge.archivedTitle}
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {{cards.length === 0 ? dict.knowledge.archivedEmpty : dict.knowledge.archivedCount.replace("{n}", String(cards.length))}}
        </p>
      </div>

      {cards.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mb-4">
            <Archive className="h-8 w-8 text-amber-400" />
          </div>
          <p className="text-muted-foreground text-sm">{dict.knowledge.nothingHere}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {cards.map((card) => (
            <div
              key={card.id}
              className="flex items-start gap-4 rounded-xl border border-border bg-card p-4"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={cn(
                      "inline-flex items-center justify-center w-5 h-5 rounded-full text-white text-xs font-bold shrink-0",
                      getBoxColorUtil(card.leitner_box)
                    )}
                  >
                    {card.leitner_box}
                  </span>
                  <span className="text-xs text-muted-foreground">{getBoxLabelUtil(card.leitner_box, locale)}</span>
                  {card.archived_at && (
                    <span className="text-xs text-muted-foreground ml-auto shrink-0">
                      {{dict.knowledge.archivedAgo}}{formatRelativeDate(card.archived_at, locale)}
                    </span>
                  )}
                </div>
                <p className="text-sm font-medium line-clamp-2">{card.question}</p>
                <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{card.answer}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-xs"
                  onClick={() => handleRestore(card)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {dict.knowledge.restore}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="gap-1.5 text-xs text-destructive hover:text-destructive"
                  onClick={() => handleDelete(card)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {dict.knowledge.deleteLabel}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
