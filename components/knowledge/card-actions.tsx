"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal, Pencil, Trash2, Copy, Archive } from "lucide-react"
import { toast } from "sonner"
import { Card } from "@/types"
import { useI18n } from "@/components/i18n/locale-provider"

interface CardActionsProps {
  card: Card
  onEdit: (card: Card) => void
  onDelete: () => void
  onDuplicate: () => void
}

export function CardActions({
  card,
  onEdit,
  onDelete,
  onDuplicate,
}: CardActionsProps) {
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const { dict } = useI18n()

  async function handleArchive() {
    setLoading(true)
    const { error } = await supabase
      .from("cards")
      .update({ archived_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", card.id)
    setLoading(false)
    if (error) {
      toast.error(dict.knowledge.failedArchive)
      return
    }
    toast.success(dict.knowledge.cardArchived)
    onDelete()
  }

  async function handleDelete() {
    if (!confirm(dict.knowledge.confirmDeleteCard)) return
    setLoading(true)
    const { error } = await supabase.from("cards").delete().eq("id", card.id)
    setLoading(false)
    if (error) {
      toast.error(dict.knowledge.failedDelete)
      return
    }
    toast.success(dict.knowledge.cardDeleted)
    onDelete()
  }

  async function handleDuplicate() {
    setLoading(true)
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return

    const { error } = await supabase.from("cards").insert({
      user_id: user.id,
      folder_id: card.folder_id,
      question: card.question,
      answer: card.answer,
      leitner_box: 0,
      next_review_at: new Date().toISOString(),
    })
    setLoading(false)
    if (error) {
      toast.error(dict.knowledge.failedDuplicate)
      return
    }
    toast.success(dict.knowledge.cardDuplicated)
    onDuplicate()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-7 w-7" disabled={loading}>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onEdit(card)}>
          <Pencil className="mr-2 h-4 w-4" />
          {dict.knowledge.edit}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleDuplicate}>
          <Copy className="mr-2 h-4 w-4" />
          {dict.knowledge.duplicate}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleArchive} className="text-amber-600 focus:text-amber-600">
          <Archive className="mr-2 h-4 w-4" />
          {dict.knowledge.archive}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={handleDelete}
          className="text-destructive focus:text-destructive"
        >
          <Trash2 className="mr-2 h-4 w-4" />
          {dict.knowledge.deleteLabel}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
