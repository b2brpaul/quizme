import { Card } from "@/types"
import { getBoxLabel } from "@/lib/leitner"
import { cn } from "@/lib/utils"
import { useI18n } from "@/components/i18n/locale-provider"

interface TrainingCardProps {
  card: Card
  cardIndex: number
  totalCards: number
}

export function TrainingCard({ card, cardIndex, totalCards }: TrainingCardProps) {
  const { dict, locale } = useI18n()
  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Card number */}
      <p className="text-sm text-muted-foreground text-center mb-4">
        {dict.train.cardLabel} {cardIndex + 1} {dict.train.of} {totalCards}
      </p>

      {/* Flashcard */}
      <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-white to-indigo-50/30 shadow-lg p-4 sm:p-8 min-h-[160px] sm:min-h-[220px] flex flex-col items-center justify-center text-center">
        <div className="mb-4">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full",
              card.leitner_box === 0
                ? "bg-gray-100 text-gray-600"
                : "bg-indigo-100 text-indigo-700"
            )}
          >
            <span className="w-2 h-2 rounded-full bg-current opacity-60" />
            {getBoxLabel(card.leitner_box, locale)}
          </span>
        </div>

        <h2 className="text-xl font-semibold text-slate-800 leading-relaxed">
          {card.question}
        </h2>

        <p className="mt-4 text-sm text-muted-foreground">
          {dict.train.typeAnswerBelow}
        </p>
      </div>
    </div>
  )
}
