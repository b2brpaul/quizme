"use client"

import { useState, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, Folder } from "@/types"
import { formatRelativeDate } from "@/lib/utils"
import { getBoxColor as getBoxColorUtil, getBoxLabel as getBoxLabelUtil } from "@/lib/leitner"
import { cn } from "@/lib/utils"
import { CardActions } from "./card-actions"
import { FolderClosed, FolderOpen, Archive, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { useI18n } from "@/components/i18n/locale-provider"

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
  const [showArchiveDialog, setShowArchiveDialog] = useState(false)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)
  const wasTouchRef = useRef(false)
  const wasScrollingRef = useRef(false)
  const supabase = createClient()
  const { dict, locale } = useI18n()

  function handleTouchStart(e: React.TouchEvent) {
    const t = e.touches[0]
    touchStartRef.current = { x: t.clientX, y: t.clientY }
    wasTouchRef.current = true
    wasScrollingRef.current = false
    setIsSwiping(false)
  }

  function handleTouchMove(e: React.TouchEvent) {
    if (!touchStartRef.current) return
    const t = e.touches[0]
    const dx = t.clientX - touchStartRef.current.x
    const dy = t.clientY - touchStartRef.current.y
    if (Math.abs(dy) > 8) {
      wasScrollingRef.current = true
    }
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      setIsSwiping(true)
      setSwipeX(Math.max(-MAX_SWIPE, Math.min(MAX_SWIPE, dx)))
    }
  }

  function handleTouchEnd() {
    const wasScrolling = wasScrollingRef.current
    wasScrollingRef.current = false
    if (!isSwiping && !wasScrolling) {
      setFlipped((f) => !f)
    } else if (swipeX < -SWIPE_THRESHOLD) {
      setShowArchiveDialog(true)
    } else if (swipeX > SWIPE_THRESHOLD) {
      setShowFolderDialog(true)
    }
    setSwipeX(0)
    setIsSwiping(false)
    touchStartRef.current = null
    setTimeout(() => { wasTouchRef.current = false }, 350)
  }

  function handleClick() {
    if (wasTouchRef.current) return
    setFlipped((f) => !f)
  }

  async function handleArchive() {
    const { error } = await supabase
      .from("cards")
      .update({ archived_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", card.id)
    if (error) {
      toast.error(dict.knowledge.failedArchive)
      return
    }
    toast.success(dict.knowledge.cardArchived)
    onDelete() // refresh list
  }

  async function handleDelete() {
    const { error } = await supabase.from("cards").delete().eq("id", card.id)
    if (error) {
      toast.error(dict.knowledge.failedDelete)
      return
    }
    toast.success(dict.knowledge.cardDeleted)
    onDelete()
  }

  async function handleAssignFolder(folderId: string | null) {
    const { error } = await supabase
      .from("cards")
      .update({ folder_id: folderId, updated_at: new Date().toISOString() })
      .eq("id", card.id)
    if (error) {
      toast.error(dict.knowledge.failedUpdateFolder)
      return
    }
    toast.success(folderId ? dict.knowledge.movedToFolder : dict.knowledge.removedFromFolder)
    setShowFolderDialog(false)
    onFolderChange()
  }

  const deleteIntensity = Math.min(1, Math.max(0, (-swipeX - 10) / (MAX_SWIPE - 10)))
  const folderIntensity = Math.min(1, Math.max(0, (swipeX - 10) / (MAX_SWIPE - 10)))

  return (
    <>
      <div className="group relative rounded-xl overflow-hidden" style={{ height: "180px" }}>
        {/* Swipe-left zone: archive (revealed on right) */}
        <div
          className="absolute right-0 top-0 h-full w-28 bg-amber-500 flex flex-col items-center justify-center gap-1 rounded-r-xl"
          style={{ opacity: deleteIntensity }}
        >
          <Archive className="h-6 w-6 text-white" />
          <span className="text-white text-xs font-semibold">{dict.knowledge.archiveZone}</span>
        </div>

        {/* Swipe-right zone: folder (revealed on left) */}
        <div
          className="absolute left-0 top-0 h-full w-28 bg-indigo-500 flex flex-col items-center justify-center gap-1 rounded-l-xl"
          style={{ opacity: folderIntensity }}
        >
          <FolderOpen className="h-6 w-6 text-white" />
          <span className="text-white text-xs font-semibold">{dict.knowledge.folderZone}</span>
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
                    {getBoxLabelUtil(card.leitner_box, locale)}
                  </span>
                </div>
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
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {formatRelativeDate(card.next_review_at, locale)}
                  </span>
                  <span className="text-[10px] font-medium text-indigo-400 bg-indigo-50 px-1.5 py-0.5 rounded-full select-none">
                    {dict.knowledge.tapToFlip}
                  </span>
                </div>
              </div>
            </div>

            {/* Back face */}
            <div className="card-face card-face-back w-full rounded-xl border border-indigo-200 bg-indigo-50 shadow-sm p-4 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-indigo-500 uppercase tracking-wide">
                  {dict.knowledge.answer}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setFlipped(false)
                  }}
                  className="text-xs text-indigo-400 hover:text-indigo-600"
                >
                  {dict.knowledge.flipBack}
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

      {/* Archive / Delete dialog */}
      <Dialog open={showArchiveDialog} onOpenChange={setShowArchiveDialog}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{dict.knowledge.archiveDialogTitle}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground line-clamp-2">{card.question}</p>
          <div className="flex flex-col gap-2 pt-1">
            <Button
              className="w-full justify-start gap-3 bg-amber-500 hover:bg-amber-600 text-white"
              onClick={() => {
                setShowArchiveDialog(false)
                handleArchive()
              }}
            >
              <Archive className="h-4 w-4" />
              {dict.knowledge.archiveKeep}
            </Button>
            <Button
              variant="destructive"
              className="w-full justify-start gap-3"
              onClick={() => {
                setShowArchiveDialog(false)
                handleDelete()
              }}
            >
              <Trash2 className="h-4 w-4" />
              {dict.knowledge.deletePermanently}
            </Button>
          </div>
          <DialogFooter>
            <Button variant="outline" className="w-full" onClick={() => setShowArchiveDialog(false)}>
              {dict.knowledge.cancel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Folder picker dialog */}
      <Dialog open={showFolderDialog} onOpenChange={setShowFolderDialog}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{dict.knowledge.moveToFolder}</DialogTitle>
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
              {dict.knowledge.noFolder}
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
