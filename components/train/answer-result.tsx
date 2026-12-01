"use client"

import { Button } from "@/components/ui/button"
import { EvaluationResult } from "@/types"
import { CheckCircle, XCircle, ArrowRight, ChevronDown, ChevronUp } from "lucide-react"
import { cn } from "@/lib/utils"
import { useState } from "react"
import { useI18n } from "@/components/i18n/locale-provider"

interface AnswerResultProps {
  result: EvaluationResult | null
  expectedAnswer: string
  userAnswer: string
  previousBox: number
  newBox: number
  onNext: () => void
  selfEvaluateMode?: boolean
  selfEvaluateReason?: string
  onSelfEvaluate?: (isCorrect: boolean) => void
}

export function AnswerResult({
  result,
  expectedAnswer,
  userAnswer,
  previousBox,
  newBox,
  onNext,
  selfEvaluateMode,
  selfEvaluateReason,
  onSelfEvaluate,
}: AnswerResultProps) {
  const [showAnswer, setShowAnswer] = useState(false)
  const { dict } = useI18n()

  if (selfEvaluateMode && onSelfEvaluate) {
    return (
      <div className="w-full max-w-2xl mx-auto space-y-4">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-medium text-amber-800">
            {selfEvaluateReason === "api_key_missing"
              ? dict.train.selfEvalApiKey
              : selfEvaluateReason === "monthly_ai_limit"
                ? dict.train.selfEvalMonthly
                : selfEvaluateReason === "daily_ai_limit"
                  ? dict.train.selfEvalDaily
                  : dict.train.selfEvalFailed.replace("{reason}", selfEvaluateReason ?? dict.train.unknownError)}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            {dict.train.yourAnswer}
          </p>
          <p className="text-base">{userAnswer}</p>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 space-y-3">
          <p className="text-sm font-semibold text-indigo-500 uppercase tracking-wide">
            {dict.train.expectedAnswer}
          </p>
          <p className="text-base text-indigo-900">{expectedAnswer}</p>
        </div>

        <div className="flex gap-3">
          <Button
            className="flex-1 bg-green-600 hover:bg-green-700 gap-2"
            onClick={() => onSelfEvaluate(true)}
          >
            <CheckCircle className="h-4 w-4" />{dict.train.gotItRight}
          </Button>
          <Button
            className="flex-1 bg-red-600 hover:bg-red-700 gap-2"
            onClick={() => onSelfEvaluate(false)}
          >
            <XCircle className="h-4 w-4" />{dict.train.gotItWrong}
          </Button>
        </div>
      </div>
    )
  }

  if (!result) return null

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      {/* Result banner */}
      <div
        className={cn(
          "rounded-xl border p-4 flex items-start gap-3",
          result.is_correct
            ? "border-green-200 bg-green-50"
            : "border-red-200 bg-red-50"
        )}
      >
        {result.is_correct ? (
          <CheckCircle className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
        ) : (
          <XCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
        )}
        <div className="space-y-1">
          <p
            className={cn(
              "font-semibold",
              result.is_correct ? "text-green-800" : "text-red-800"
            )}
          >
            {result.is_correct ? dict.train.correctBanner : dict.train.incorrectBanner}
          </p>
          <p
            className={cn(
              "text-sm",
              result.is_correct ? "text-green-700" : "text-red-700"
            )}
          >
            {result.explanation}
          </p>
        </div>
      </div>

      {/* Box progression */}
      <div className="rounded-xl border border-border bg-muted/30 p-4">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
          {dict.train.cardProgress}
        </p>
        <div className="flex items-center gap-2 text-sm font-medium">
          <span className="px-2.5 py-0.5 bg-slate-200 text-slate-700 rounded-full">
            {dict.train.box} {previousBox}
          </span>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
          <span
            className={cn(
              "px-2.5 py-0.5 rounded-full",
              result.is_correct
                ? "bg-green-100 text-green-700"
                : "bg-red-100 text-red-700"
            )}
          >
            {dict.train.box} {newBox}
          </span>
          {result.is_correct && newBox === 7 && (
            <span className="ml-2 text-indigo-600 font-semibold">
              {dict.train.mastered}
            </span>
          )}
        </div>
      </div>

      {/* Expected answer (collapsible) */}
      <div className="rounded-xl border border-border bg-card">
        <button
          className="w-full flex items-center justify-between p-4 text-sm font-medium hover:bg-accent transition-colors rounded-xl"
          onClick={() => setShowAnswer((s) => !s)}
        >
          <span>{dict.train.expectedAnswer}</span>
          {showAnswer ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </button>
        {showAnswer && (
          <div className="px-4 pb-4 pt-0 border-t border-border">
            <p className="text-sm text-slate-700">{expectedAnswer}</p>
          </div>
        )}
      </div>

      {/* Next button */}
      <Button onClick={onNext} className="w-full gap-2" size="lg">
        {dict.train.nextCard}
        <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  )
}
