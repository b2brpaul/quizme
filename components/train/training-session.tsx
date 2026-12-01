"use client"

import { useState } from "react"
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
import { EmptyState } from "./empty-state"
import { useI18n } from "@/components/i18n/locale-provider"

type SessionState = "answering" | "reviewing" | "finished"

interface TrainingSessionProps {
  initialCards: Card[]
}

export function TrainingSession({ initialCards }: TrainingSessionProps) {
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

  const supabase = createClient()
  const { dict } = useI18n()
  const currentCard = cards[currentIndex]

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
        // Show reason + actual message for debugging
        const reason = errData.error === "api_key_missing"
          ? "api_key_missing"
          : errData.message
            ? `ai_unavailable: ${errData.message}`
            : "ai_unavailable"
        setSelfEvaluateReason(reason)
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
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center max-w-md mx-auto">
        <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mb-6 text-4xl">
          🎯
        </div>
        <h2 className="text-2xl font-bold mb-3">{dict.train.sessionComplete}</h2>
        <p className="text-muted-foreground mb-6">
          {dict.train.reviewed} {cards.length} {cards.length === 1 ? dict.train.cardSingular : dict.train.cardPlural} {dict.train.today}
        </p>
        <div className="flex gap-6 mb-8">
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
              {cards.length > 0
                ? Math.round((sessionCorrect / cards.length) * 100)
                : 0}
              %
            </p>
            <p className="text-sm text-muted-foreground">{dict.train.accuracy}</p>
          </div>
        </div>
        <EmptyState hasCards={true} />
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-8 py-4">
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
