"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { memorySnapshot, type MemoryCard } from "@/lib/memory"
import { MemoryScore } from "@/components/memory/memory-score"
import { ReminderPrompt } from "@/components/pwa/reminder-prompt"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { Card, EvaluationResult } from "@/types"
import {
  getNextBoxOnCorrect,
  getNextBoxOnIncorrect,
} from "@/lib/leitner"
import { TrainingCard } from "./training-card"
import { AnswerInput } from "./answer-input"
import { AnswerResult } from "./answer-result"
import { SessionStats } from "./session-stats"
import { useI18n } from "@/components/i18n/locale-provider"

type SessionState = "answering" | "reviewing" | "finished"

interface TrainingSessionProps {
  initialCards: Card[]
  remainingDue: number
  memoryCards: (MemoryCard & { id: string })[]
  streakBefore: number
  reviewedToday: boolean
}

export function TrainingSession({
  initialCards,
  remainingDue,
  memoryCards,
  streakBefore,
  reviewedToday,
}: TrainingSessionProps) {
  const [cards] = useState<Card[]>(initialCards)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answer, setAnswer] = useState("")
  const [state, setState] = useState<SessionState>("answering")
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<EvaluationResult | null>(null)
  const [selfEvaluateMode, setSelfEvaluateMode] = useState(false)
  const [selfEvaluateReason, setSelfEvaluateReason] = useState<string | undefined>()
  const [previousBox, setPreviousBox] = useState(0)
  const [newBox, setNewBox] = useState(0)
  const [sessionCorrect, setSessionCorrect] = useState(0)
  const [sessionIncorrect, setSessionIncorrect] = useState(0)
  // New box per reviewed card, to recompute the Score Mémoire after the Keep
  const [reviewed, setReviewed] = useState<Record<string, number>>({})

  const supabase = createClient()
  const { dict } = useI18n()
  const currentCard = cards[currentIndex]

  // Score Mémoire with this Keep's results applied (reviewed now, new box)
  const memoryAfter = useMemo(() => {
    const nowIso = new Date().toISOString()
    return memorySnapshot(
      memoryCards.map((c) =>
        c.id in reviewed
          ? { ...c, leitner_box: reviewed[c.id], last_reviewed_at: nowIso }
          : c
      )
    )
  }, [memoryCards, reviewed])

  function quickEvaluate(expected: string, user: string): EvaluationResult | null {
    const normalize = (s: string) =>
      s.toLowerCase().trim().replace(/[^\w\s]/g, "").replace(/\s+/g, " ")
    if (normalize(expected) === normalize(user)) {
      return { is_correct: true, explanation: dict.train.quickMatch }
    }
    return null
  }

  async function handleSubmit() {
    if (!answer.trim() || loading) return

    const obvious = quickEvaluate(currentCard.answer, answer.trim())
    if (obvious) {
      const prev = currentCard.leitner_box
      const next = getNextBoxOnCorrect(prev)
      setPreviousBox(prev)
      setNewBox(next)
      setResult(obvious)
      await saveReview(obvious.is_correct, obvious.explanation, prev, next)
      setState("reviewing")
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expected_answer: currentCard.answer,
          user_answer: answer.trim(),
        }),
      })

      if (response.status === 503) {
        // AI unavailable — switch to self-evaluate mode
        const errData = await response.json().catch(() => ({}))
        // Technical detail for debugging only: the user gets a plain message.
        console.error("AI evaluation unavailable:", errData.error, errData.message)
        setSelfEvaluateReason("ai_unavailable")
        setSelfEvaluateMode(true)
        setState("reviewing")
        setLoading(false)
        return
      }

      if (response.status === 429) {
        // Daily AI quota reached — self-evaluate for free, unlimited
        const errData = await response.json().catch(() => ({}))
        setSelfEvaluateReason(
          errData.error === "quota_exceeded" ? "monthly_ai_limit" : "daily_ai_limit"
        )
        setSelfEvaluateMode(true)
        setState("reviewing")
        setLoading(false)
        return
      }

      const data = await response.json()
      setResult(data as EvaluationResult)

      const prev = currentCard.leitner_box
      const next = data.is_correct
        ? getNextBoxOnCorrect(prev)
        : getNextBoxOnIncorrect(prev)
      setPreviousBox(prev)
      setNewBox(next)

      // Save review to DB
      await saveReview(data.is_correct, data.explanation, prev, next)

      setState("reviewing")
    } catch {
      // Fallback to self-evaluate
      setSelfEvaluateMode(true)
      setState("reviewing")
    } finally {
      setLoading(false)
    }
  }

  async function handleSelfEvaluate(isCorrect: boolean) {
    const prev = currentCard.leitner_box
    const next = isCorrect
      ? getNextBoxOnCorrect(prev)
      : getNextBoxOnIncorrect(prev)
    setPreviousBox(prev)
    setNewBox(next)
    setResult({ is_correct: isCorrect, explanation: dict.train.selfEvaluated })

    await saveReview(isCorrect, null, prev, next)
    setSelfEvaluateMode(false)
  }

  async function saveReview(
    isCorrect: boolean,
    explanation: string | null,
    prev: number,
    next: number
  ) {
    // Atomic: advances the card AND inserts the review_history row in one
    // Postgres transaction (record_review RPC). Counters are incremented
    // server-side to avoid drift.
    const { error } = await supabase.rpc("record_review", {
      p_card_id: currentCard.id,
      p_user_answer: answer.trim(),
      p_is_correct: isCorrect,
      p_explanation: explanation,
      p_previous_box: prev,
      p_new_box: next,
    })

    if (error) {
      console.error("record_review failed:", error)
      toast.error(dict.train.saveError)
    }

    setReviewed((r) => ({ ...r, [currentCard.id]: next }))

    if (isCorrect) {
      setSessionCorrect((c) => c + 1)
    } else {
      setSessionIncorrect((c) => c + 1)
    }
  }

  function handleNext() {
    const nextIndex = currentIndex + 1
    if (nextIndex >= cards.length) {
      setState("finished")
      return
    }
    setCurrentIndex(nextIndex)
    setAnswer("")
    setResult(null)
    setSelfEvaluateMode(false)
    setState("answering")
  }

  if (state === "finished") {
    const saved = sessionCorrect
    const streak = reviewedToday ? streakBefore : streakBefore + 1
    const savedText =
      saved === 1
        ? dict.train.doseSavedSingular
        : dict.train.doseSavedPlural.replace("{n}", String(saved))
    const streakText =
      streak === 1
        ? dict.train.streakSingular
        : dict.train.streakPlural.replace("{n}", String(streak))

    async function share() {
      const text = dict.train.shareText
        .replace("{n}", String(saved))
        .replace("{s}", String(streak))
      try {
        if (navigator.share) {
          await navigator.share({ text, url: window.location.origin })
        } else {
          await navigator.clipboard.writeText(`${text} ${window.location.origin}`)
          toast.success(dict.train.shareCopied)
        }
      } catch {
        // User closed the share sheet: nothing to do
      }
    }

    return (
      <div className="flex flex-col items-center py-10 text-center max-w-md mx-auto gap-6">
        <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center text-4xl">
          🎯
        </div>
        <div>
          <h2 className="text-2xl font-bold mb-2">{dict.train.doseDoneTitle}</h2>
          <p className="text-lg font-semibold text-indigo-700">{savedText}</p>
          <p className="text-sm font-medium text-orange-600 mt-1">{streakText}</p>
        </div>
        <div className="flex gap-6">
          <div className="text-center">
            <p className="text-3xl font-bold text-green-600">{sessionCorrect}</p>
            <p className="text-sm text-muted-foreground">{dict.train.correct}</p>
          </div>
          <div className="text-center">
            <p className="text-3xl font-bold text-red-500">{sessionIncorrect}</p>
            <p className="text-sm text-muted-foreground">{dict.train.incorrect}</p>
          </div>
          <div className="text-center">
            <p className="text-3xl font-bold text-indigo-600">
              {cards.length > 0 ? Math.round((sessionCorrect / cards.length) * 100) : 0}%
            </p>
            <p className="text-sm text-muted-foreground">{dict.train.accuracy}</p>
          </div>
        </div>
        <MemoryScore snapshot={memoryAfter} labels={dict.memory} compact />
        <ReminderPrompt />
        <div className="flex flex-col sm:flex-row gap-3 w-full">
          <Button onClick={share} className="gap-2 flex-1" size="lg">
            <Share2 className="h-4 w-4" />
            {dict.train.share}
          </Button>
          {remainingDue > 0 ? (
            <Button asChild variant="outline" size="lg" className="flex-1">
              <a href="/dashboard/train">
                {dict.train.anotherDose.replace("{n}", String(remainingDue))}
              </a>
            </Button>
          ) : (
            <Button asChild variant="outline" size="lg" className="flex-1">
              <Link href="/dashboard/stats">{dict.train.seeMemory}</Link>
            </Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-8 py-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600 -mb-4">
        {dict.train.doseLabel}
      </p>
      {/* Progress */}
      <SessionStats
        current={currentIndex + (state === "reviewing" ? 1 : 0)}
        total={cards.length}
        correct={sessionCorrect}
        incorrect={sessionIncorrect}
      />

      {/* Card */}
      <TrainingCard
        card={currentCard}
        cardIndex={currentIndex}
        totalCards={cards.length}
      />

      {/* Answer or Result */}
      {state === "answering" && (
        <AnswerInput
          value={answer}
          onChange={setAnswer}
          onSubmit={handleSubmit}
          loading={loading}
        />
      )}

      {state === "reviewing" && (
        <AnswerResult
          result={result}
          expectedAnswer={currentCard.answer}
          userAnswer={answer}
          previousBox={previousBox}
          newBox={newBox}
          onNext={handleNext}
          selfEvaluateMode={selfEvaluateMode}
          selfEvaluateReason={selfEvaluateReason}
          onSelfEvaluate={handleSelfEvaluate}
        />
      )}
    </div>
  )
}
