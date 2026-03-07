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

interface ArchivedCardListProps {
  initialCards: Card[]
}

export function ArchivedCardList({ initialCards }: ArchivedCardListProps) {
  const [cards, setCards] = useState<Card[]>(initialCards)
  const supabase = createClient()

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
      toast.error("Failed to restore card")
      return
    }
    toast.success("Card restored to your deck")
    refresh()
  }

  async function handleDelete(card: Card) {
    if (!confirm("Delete this card permanently? This cannot be undone.")) return
    const { error } = await supabase.from("cards").delete().eq("id", card.id)
    if (error) {
      toast.error("Failed to delete card")
      return
    }
    toast.success("Card deleted")
    refresh()
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Archive className="h-5 w-5 text-amber-500" />
          Archived Cards
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          {cards.length === 0
            ? "No archived cards."
            : `${cards.length} archived ${cards.length === 1 ? "card" : "cards"} — restore to add back to your deck, or delete permanently.`}
        </p>
      </div>

      {cards.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mb-4">
            <Archive className="h-8 w-8 text-amber-400" />
          </div>
          <p className="text-muted-foreground text-sm">Nothing here yet.</p>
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
                  <span className="text-xs text-muted-foreground">{getBoxLabelUtil(card.leitner_box)}</span>
                  {card.archived_at && (
                    <span className="text-xs text-muted-foreground ml-auto shrink-0">
                      Archived {formatRelativeDate(card.archived_at)}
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
                  Restore
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="gap-1.5 text-xs text-destructive hover:text-destructive"
                  onClick={() => handleDelete(card)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
