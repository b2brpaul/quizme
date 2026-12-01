import { useI18n } from "@/components/i18n/locale-provider"

interface SessionStatsProps {
  current: number
  total: number
  correct: number
  incorrect: number
}

export function SessionStats({
  current,
  total,
  correct,
  incorrect,
}: SessionStatsProps) {
  const { dict } = useI18n()
  const progress = total > 0 ? (current / total) * 100 : 0

  return (
    <div className="w-full max-w-2xl mx-auto space-y-3">
      {/* Progress bar */}
      <div className="flex items-center gap-3">
        <div className="flex-1 bg-slate-200 rounded-full h-2">
          <div
            className="bg-indigo-600 h-2 rounded-full transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="text-sm font-medium text-muted-foreground whitespace-nowrap">
          {current}/{total}
        </span>
      </div>

      {/* Mini stats */}
      {(correct > 0 || incorrect > 0) && (
        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-1.5 text-green-600 font-medium">
            <span className="w-2 h-2 rounded-full bg-green-500" />
            {correct} {correct === 1 ? dict.train.correctSingular : dict.train.correctPlural}
          </span>
          <span className="flex items-center gap-1.5 text-red-500 font-medium">
            <span className="w-2 h-2 rounded-full bg-red-400" />
            {incorrect} {incorrect === 1 ? dict.train.incorrectSingular : dict.train.incorrectPlural}
          </span>
        </div>
      )}
    </div>
  )
}
