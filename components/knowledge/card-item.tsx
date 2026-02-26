"use client"

import { useState } from "react"
import { Card } from "@/types"
import { formatRelativeDate } from "@/lib/utils"
import { getBoxColor as getBoxColorUtil, getBoxLabel as getBoxLabelUtil } from "@/lib/leitner"
import { cn } from "@/lib/utils"
import { CardActions } from "./card-actions"
import { FolderClosed } from "lucide-react"

interface CardItemProps {
  card: Card
  onEdit: (card: Card) => void
  onDelete: () => void
  onDuplicate: () => void
}

export function CardItem({ card, onEdit, onDelete, onDuplicate }: CardItemProps) {
  const [flipped, setFlipped] = useState(false)

  return (
    <div className="group relative">
      {/* Card flip container */}
      <div
        className={cn("perspective cursor-pointer")}
        onClick={() => setFlipped((f) => !f)}
        style={{ height: "180px" }}
      >
        <div
          className={cn(
            "card-flip w-full h-full",
            flipped && "flipped"
          )}
        >
          {/* Front face */}
          <div className="card-face w-full h-full rounded-xl border border-border bg-card shadow-sm hover:shadow-md transition-shadow p-4 flex flex-col">
            {/* Box indicator */}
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
              <div
                className="opacity-0 group-hover:opacity-100 transition-opacity"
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

            {/* Question */}
            <div className="flex-1 flex items-start">
              <p className="text-sm font-medium line-clamp-3 leading-relaxed">
                {card.question}
              </p>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-border">
              {card.folder ? (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <FolderClosed className="h-3 w-3" />
                  <span className="truncate max-w-[80px]">
                    {card.folder.name}
                  </span>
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
  )
}
