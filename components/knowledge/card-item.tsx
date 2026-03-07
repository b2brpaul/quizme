"use client"

import { useState, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, Folder } from "@/types"
import { formatRelativeDate } from "@/lib/utils"
import { getBoxColor as getBoxColorUtil, getBoxLabel as getBoxLabelUtil } from "@/lib/leitner"
import { cn } from "@/lib/utils"
import { CardActions } from "./card-actions"
import { FolderClosed, FolderOpen, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"

interface CardItemProps {
  card: Card
  folders: Folder[]
  onEdit: (card: Card) => void
  onDelete: () => void
  onDuplicate: () => void
  onFolderChange: () => void
}

const SWIPE_THRESHOLD = 70
const MAX_SWIPE = 110

export function CardItem({ card, folders, onEdit, onDelete, onDuplicate, onFolderChange }: CardItemProps) {
  const [flipped, setFlipped] = useState(false)
  const [swipeX, setSwipeX] = useState(0)
  const [isSwiping, setIsSwiping] = useState(false)
  const [showFolderDialog, setShowFolderDialog] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const wasTouchRef = useRef(false)
  const supabase = createClient()

  function handleTouchStart(e: React.TouchEvent) {
    const t = e.touches[0]
    touchStartRef.current = { x: t.clientX, y: t.clientY }
    wasTouchRef.current = true
    setIsSwiping(false)
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (!touchStartRef.current) return
    const t = e.touches[0]
    const dx = t.clientX - touchStartRef.current.x
    const dy = t.clientY - touchStartRef.current.y
    // Only activate horizontal swipe when horizontal motion dominates
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      setIsSwiping(true)
      setSwipeX(Math.max(-MAX_SWIPE, Math.min(MAX_SWIPE, dx)))
    }
  }

  function handleTouchEnd() {
    if (!isSwiping) {
      // Short tap → flip
      setFlipped((f) => !f)
    } else if (swipeX < -SWIPE_THRESHOLD) {
      setShowDeleteDialog(true)
    } else if (swipeX > SWIPE_THRESHOLD) {
      setShowFolderDialog(true)
    }
    setSwipeX(0)
    setIsSwiping(false)
    touchStartRef.current = null
    // Block the synthetic click event that follows a touch event
    setTimeout(() => { wasTouchRef.current = false }, 350)
  }

  function handleClick() {
    if (wasTouchRef.current) return
    setFlipped((f) => !f)
  }

  async function handleDelete() {
    const { error } = await supabase.from("cards").delete().eq("id", card.id)
    if (error) {
      toast.error("Failed to delete card")
      return
    }
    toast.success("Card deleted")
    onDelete()
  }

  async function handleAssignFolder(folderId: string | null) {
    const { error } = await supabase
      .from("cards")
      .update({ folder_id: folderId, updated_at: new Date().toISOString() })
      .eq("id", card.id)
    if (error) {
      toast.error("Failed to update folder")
      return
    }
    toast.success(folderId ? "Card moved to folder" : "Removed from folder")
    setShowFolderDialog(false)
    onFolderChange()
  }

  const deleteIntensity = Math.min(1, Math.max(0, (-swipeX - 10) / (MAX_SWIPE - 10)))
  const folderIntensity = Math.min(1, Math.max(0, (swipeX - 10) / (MAX_SWIPE - 10)))

  return (
    <>
      <div className="group relative rounded-xl overflow-hidden" style={{ height: "180px" }}>
        {/* Swipe-left zone: delete (revealed on right) */}
        <div
          className="absolute right-0 top-0 h-full w-28 bg-red-500 flex flex-col items-center justify-center gap-1 rounded-r-xl"
          style={{ opacity: deleteIntensity }}
        >
          <Trash2 className="h-6 w-6 text-white" />
          <span className="text-white text-xs font-semibold">Delete</span>
        </div>

        {/* Swipe-right zone: folder (revealed on left) */}
        <div
          className="absolute left-0 top-0 h-full w-28 bg-indigo-500 flex flex-col items-center justify-center gap-1 rounded-l-xl"
          style={{ opacity: folderIntensity }}
        >
          <FolderOpen className="h-6 w-6 text-white" />
          <span className="text-white text-xs font-semibold">Folder</span>
        </div>

        {/* Card (translates on swipe) */}
        <div
          className="absolute inset-0 perspective cursor-pointer"
          style={{
            transform: `translateX(${swipeX}px)`,
            transition: isSwiping ? "none" : "transform 0.22s ease-out",
            touchAction: "pan-y",
          }}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onClick={handleClick}
        >
          <div className={cn("card-flip w-full h-full", flipped && "flipped")}>
            {/* Front face */}
            <div className="card-face w-full h-full rounded-xl border border-border bg-card shadow-sm hover:shadow-md transition-shadow p-4 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center justify-center w-5 h-5 rounded-full text-white text-xs font-bold",
                      getBoxColorUtil(card.leitner_box)
                    )}
                  >
                    {card.leitner_box}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">
                    {getBoxLabelUtil(card.leitner_box)}
                  </span>
                </div>
                {/* Always visible on mobile, hover-only on desktop */}
                <div
                  className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                  onClick={(e) => e.stopPropagation()}
                >
                  <CardActions
                    card={card}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onDuplicate={onDuplicate}
                  />
                </div>
              </div>

              <div className="flex-1 flex items-start">
                <p className="text-sm font-medium line-clamp-3 leading-relaxed">
                  {card.question}
                </p>
              </div>

              <div className="flex items-center justify-between mt-2 pt-2 border-t border-border">
                {card.folder ? (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <FolderClosed className="h-3 w-3" />
                    <span className="truncate max-w-[80px]">{card.folder.name}</span>
                  </div>
                ) : (
                  <span />
                )}
                <span className="text-xs text-muted-foreground">
                  {formatRelativeDate(card.next_review_at)}
                </span>
              </div>
            </div>

            {/* Back face */}
            <div className="card-face card-face-back w-full rounded-xl border border-indigo-200 bg-indigo-50 shadow-sm p-4 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-indigo-500 uppercase tracking-wide">
                  Answer
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setFlipped(false)
                  }}
                  className="text-xs text-indigo-400 hover:text-indigo-600"
                >
                  flip back
                </button>
              </div>
              <div className="flex-1 flex items-start">
                <p className="text-sm font-medium text-indigo-900 line-clamp-4 leading-relaxed">
                  {card.answer}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this card?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground line-clamp-2">
            {card.question}
          </p>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setShowDeleteDialog(false)
                handleDelete()
              }}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Folder picker dialog */}
      <Dialog open={showFolderDialog} onOpenChange={setShowFolderDialog}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Move to folder</DialogTitle>
          </DialogHeader>
          <div className="space-y-1 pt-1">
            <button
              onClick={() => handleAssignFolder(null)}
              className={cn(
                "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left",
                !card.folder_id
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-muted-foreground hover:bg-accent"
              )}
            >
              <FolderOpen className="h-4 w-4 shrink-0" />
              No folder
            </button>
            {folders.map((folder) => (
              <button
                key={folder.id}
                onClick={() => handleAssignFolder(folder.id)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left",
                  card.folder_id === folder.id
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-muted-foreground hover:bg-accent"
                )}
              >
                <FolderClosed className="h-4 w-4 shrink-0" />
                {folder.name}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
