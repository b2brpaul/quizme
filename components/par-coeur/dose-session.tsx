"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Check, Eye, Mic, Share2, Square, Volume2, X } from "lucide-react"
import { haptic } from "@/lib/haptic"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/components/i18n/locale-provider"
import { Countdown, MasteryBar } from "@/components/par-coeur/countdown"
import { speak, stopSpeaking, useRecognition } from "@/components/par-coeur/speech"
import { VoicePicker } from "@/components/par-coeur/voice-picker"
import { Milestone } from "@/components/par-coeur/milestone"
import { crossedMilestone } from "@/lib/milestones"
import { shareProgressImage } from "@/lib/share-card"
import { enqueueReview, flushReviews, sendReview } from "@/lib/offline-queue"
import { Coach, type KeepJournalEntry } from "@/components/par-coeur/coach"
import { DailyLoop } from "@/components/par-coeur/daily-loop"
import { ReminderPrompt } from "@/components/pwa/reminder-prompt"
import {
  compareRecitation,
  maskPassage,
  nextReviewAt,
  startLevel,
  textMastery,
  words,
  PASS_ACCURACY,
  type Level,
  type RecitationResult,
} from "@/lib/par-coeur"
import type { TextPassage } from "@/types"

const MAX_MISSES = 2
const DAY_MS = 86_400_000

interface Props {
  textId: string
  title: string
  daysLeft: number | null
  queue: TextPassage[]
  allPassages: TextPassage[]
  /** Passages still planned today after this Keep. */
  remaining?: number
  targetDate?: string | null
  kind?: string
}

type Phase = "practice" | "revealed" | "graded"

export function DoseSession({ textId, title, daysLeft, queue, allPassages, remaining = 0, targetDate = null, kind = "other" }: Props) {
  const { dict, locale } = useI18n()
  const t = dict.parCoeur
  const [index, setIndex] = useState(0)
  const [level, setLevel] = useState<Level>(() => (queue[0] ? startLevel(queue[0].leitner_box) : 0))
  const [phase, setPhase] = useState<Phase>("practice")
  const [misses, setMisses] = useState(0)
  const [typed, setTyped] = useState("")
  const [result, setResult] = useState<RecitationResult | null>(null)
  const [updates, setUpdates] = useState<Record<string, Partial<TextPassage>>>({})
  const [done, setDone] = useState(queue.length === 0)
  // What happened to each passage, for the coach at the end.
  const [journal, setJournal] = useState<KeepJournalEntry[]>([])
  const missedWords = useRef<Set<string>>(new Set())
  const inFlight = useRef<Promise<void>[]>([])

  const passage = queue[index]
  const dialogue = passage?.dialogue && passage.dialogue.length > 0 ? passage.dialogue : null
  const tokens = useMemo(
    () => (passage ? maskPassage(passage.content, level, passage.position) : []),
    [passage, level],
  )

  const current = useMemo(() => allPassages.map((p) => ({ ...p, ...updates[p.id] })), [allPassages, updates])
  const mastery = useMemo(() => textMastery(current), [current])
  const [masteryBefore] = useState(() => textMastery(allPassages))
  const milestone = crossedMilestone(masteryBefore, mastery)

  const mic = useRecognition(locale, setTyped)

  useEffect(() => {
    const flush = () => void flushReviews(createClient())
    flush()
    window.addEventListener("online", flush)
    return () => window.removeEventListener("online", flush)
  }, [])

  function listen() {
    if (passage) speak(passage.content, locale)
  }

  function listenCue() {
    if (passage?.cue) speak(passage.cue, locale)
  }

  function toggleMic() {
    if (mic.listening) {
      mic.stop()
      return
    }
    if (!mic.start()) toast.error(t.micUnsupported)
  }

  function resetStep(nextLevel: Level) {
    stopSpeaking()
    mic.stop()
    mic.reset()
    setLevel(nextLevel)
    setPhase("practice")
    setTyped("")
    setResult(null)
  }

  async function finishPassage(success: boolean, missCount: number = misses) {
    const now = new Date()
    const newBox = success ? Math.min(passage.leitner_box + 1, 7) : 1
    const next = success ? nextReviewAt(newBox, daysLeft, now) : new Date(now.getTime() + DAY_MS)
    const patch = {
      leitner_box: newBox,
      next_review_at: next.toISOString(),
      last_reviewed_at: now.toISOString(),
      review_count: passage.review_count + 1,
      correct_count: passage.correct_count + (success ? 1 : 0),
    }
    setUpdates((u) => ({ ...u, [passage.id]: patch }))
    const entry: KeepJournalEntry = {
      text: passage.content,
      success,
      misses: missCount,
      missedWords: [...missedWords.current].slice(0, 40),
    }
    setJournal((j) => [...j, entry])
    missedWords.current = new Set()
    // Saved in the background: the Keep never waits for the network.
    // Offline, the review waits on the device and is sent when back online.
    const review = { passageId: passage.id, success, newBox, patch }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueReview(review)
    } else {
      inFlight.current.push(
        sendReview(createClient(), review)
          .catch(() => false)
          .then((ok) => {
            if (!ok) {
              enqueueReview(review)
              toast.message(t.savedOffline)
            }
          }),
      )
    }

    const nextIndex = index + 1
    if (nextIndex >= queue.length) {
      // The end screen links to the next Keep, planned by the server:
      // make sure every review has reached it first.
      await Promise.all(inFlight.current)
      setDone(true)
      return
    }
    setIndex(nextIndex)
    setMisses(0)
    resetStep(startLevel(queue[nextIndex].leitner_box))
  }

  function succeedLevel() {
    haptic()
    if (level < 3) resetStep((level + 1) as Level)
    else void finishPassage(misses === 0)
  }

  function missLevel() {
    const m = misses + 1
    setMisses(m)
    if (m >= MAX_MISSES) {
      void finishPassage(false, m)
      return
    }
    resetStep(Math.max(0, level - 1) as Level)
  }

  function check() {
    mic.stop()
    const r = compareRecitation(passage.content, typed)
    for (const w of r.expected) if (!w.ok) missedWords.current.add(w.word)
    setResult(r)
    setPhase("graded")
  }

  async function share() {
    const d = daysLeft !== null && daysLeft > 0 ? t.daysLeft.replace("{n}", String(daysLeft)) : ""
    const text = t.shareText.replace("{p}", String(mastery)).replace("{t}", title).replace("{d}", d).trim()
    try {
      const file = await shareProgressImage({ title, mastery, daysLeft, labels: t }).catch(() => null)
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text })
      } else if (navigator.share) {
        await navigator.share({ text, url: window.location.origin })
      } else {
        await navigator.clipboard.writeText(`${text} ${window.location.origin}`)
        toast.success(t.shareCopied)
      }
    } catch {
      // Share sheet closed
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-xl space-y-6 py-6 text-center">
        <div className="text-5xl">🎭</div>
        <h1 className="text-3xl font-bold">{t.doneTitle}</h1>
        <p className="text-muted-foreground">{Object.keys(updates).length === 1 ? t.doneBodyOne : t.doneBody.replace("{n}", String(Object.keys(updates).length))}</p>
        <div className="rounded-2xl border border-border bg-white p-6 text-left shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <p className="text-lg font-semibold">{t.mastery.replace("{n}", String(mastery))}</p>
            <Countdown daysLeft={daysLeft} labels={t} />
          </div>
          <MasteryBar value={mastery} className="mt-3" />
          <DailyLoop passages={current} gain={mastery - masteryBefore} targetDate={targetDate} />
        </div>
        {milestone !== null && <Milestone value={milestone} />}
        <Coach journal={journal} kind={kind} daysLeft={daysLeft} mastery={mastery} />
        <ReminderPrompt />
        <div className="flex flex-wrap justify-center gap-3">
          <Button variant="outline" className="gap-2" onClick={share}>
            <Share2 className="h-4 w-4" />
            {t.shareImage}
          </Button>
          {remaining > 0 && (
            <Button asChild variant="outline">
              {/* Full reload: the server plans the next Keep from fresh data. */}
              <a href={`/dashboard/par-coeur/${textId}/keep`}>
                {remaining === 1 ? t.anotherKeepOne : t.anotherKeep.replace("{n}", String(remaining))}
              </a>
            </Button>
          )}
          <Button asChild>
            <Link href={`/dashboard/par-coeur/${textId}`}>{t.backToText}</Link>
          </Button>
        </div>
      </div>
    )
  }

  const passed = result ? result.accuracy >= PASS_ACCURACY : false

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={`/dashboard/par-coeur/${textId}`}
          aria-label={t.closeSession}
          className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <X className="h-5 w-5 shrink-0" />
          <span className="truncate">{title}</span>
        </Link>
        <Countdown daysLeft={daysLeft} labels={t} />
      </div>
      {passage.cue && <VoicePicker />}

      <div className="flex items-center gap-3">
        <span className="shrink-0 text-sm font-medium text-muted-foreground">
          {t.passageOf.replace("{i}", String(index + 1)).replace("{n}", String(queue.length))}
        </span>
        <div className="h-1.5 w-full rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${(index / queue.length) * 100}%` }} />
        </div>
      </div>

      {passage.cue && !dialogue && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-bold uppercase tracking-wide text-amber-800">
              {passage.cue_speaker ? t.cueFrom.replace("{name}", passage.cue_speaker) : t.cueBefore}
            </p>
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-amber-800" onClick={listenCue}>
              <Volume2 className="h-4 w-4" />
              {t.listenCue}
            </Button>
          </div>
          <p className="mt-1 line-clamp-4 whitespace-pre-line text-sm italic text-amber-900">{passage.cue}</p>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-white p-5 sm:p-7 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-indigo-700">{t.levels[level]}</p>
            <p className="text-sm text-muted-foreground">{t.levelHint[level]}</p>
          </div>
          <div className="flex gap-1" aria-hidden>
            {[0, 1, 2, 3].map((l) => (
              <span key={l} className={`h-2 w-6 rounded-full ${l <= level ? "bg-indigo-500" : "bg-slate-200"}`} />
            ))}
          </div>
        </div>

        {/* The passage, masked for the level, or revealed */}
        {dialogue ? (
          <DialogueView
            dialogue={dialogue}
            level={level}
            phase={phase}
            result={result}
            seed={passage.position}
            yourLine={t.yourLine}
            onListen={(text) => speak(text, locale)}
          />
        ) : null}
        {dialogue && level === 3 && phase === "practice" ? (
          <div className="mt-4 space-y-2">
            <Textarea
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={mic.listening ? t.micListening : t.typeHere}
              className="min-h-[140px] text-base leading-relaxed"
            />
            {mic.supported && (
              <Button
                type="button"
                variant={mic.listening ? "destructive" : "secondary"}
                className="w-full gap-2"
                onClick={toggleMic}
              >
                {mic.listening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {mic.listening ? t.micStop : t.mic}
              </Button>
            )}
          </div>
        ) : dialogue ? null : phase === "graded" && result ? (
          <p className="whitespace-pre-line text-lg sm:text-xl leading-relaxed">
            {result.expected.map((w, i) => (
              <span key={i} className={w.ok ? "text-emerald-700" : "rounded bg-rose-100 px-0.5 font-semibold text-rose-700"}>
                {w.word}{" "}
              </span>
            ))}
          </p>
        ) : phase === "revealed" || level === 0 ? (
          <p className="whitespace-pre-line text-lg sm:text-xl leading-relaxed text-slate-800">{passage.content}</p>
        ) : level === 3 ? (
          <div className="space-y-2">
            <Textarea
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={mic.listening ? t.micListening : t.typeHere}
              className="min-h-[140px] text-base leading-relaxed"
            />
            {mic.supported && (
              <Button
                type="button"
                variant={mic.listening ? "destructive" : "secondary"}
                className="w-full gap-2"
                onClick={toggleMic}
              >
                {mic.listening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {mic.listening ? t.micStop : t.mic}
              </Button>
            )}
          </div>
        ) : (
          <p className="whitespace-pre-line text-lg sm:text-xl leading-relaxed text-slate-800">
            {tokens.map((tok, i) =>
              tok.isWord && tok.hidden ? (
                <span key={i} className="text-indigo-400 tracking-wider">{tok.shown}</span>
              ) : (
                <span key={i}>{tok.shown}</span>
              ),
            )}
          </p>
        )}

        {phase === "graded" && result && (
          <p className={`mt-4 font-semibold ${passed ? "text-emerald-700" : "text-rose-700"}`}>
            {t.accuracy.replace("{n}", String(Math.round(result.accuracy * 100)))} · {passed ? t.passed : t.failed}
          </p>
        )}
      </div>

      {/* Actions: pinned under the thumb, never below the fold */}
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap justify-center gap-3 border-t border-border bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        {level === 0 && (
          <>
            <Button variant="outline" size="lg" className="gap-2" onClick={listen}>
              <Volume2 className="h-4 w-4" />
              {t.listen}
            </Button>
            <Button size="lg" className="gap-2" onClick={succeedLevel}>
              <Check className="h-4 w-4" />
              {t.readDone}
            </Button>
          </>
        )}

        {(level === 1 || level === 2) && phase === "practice" && (
          <Button size="lg" variant="outline" className="gap-2" onClick={() => setPhase("revealed")}>
            <Eye className="h-4 w-4" />
            {t.reveal}
          </Button>
        )}

        {level === 3 && phase === "practice" && (
          <>
            <Button size="lg" variant="outline" className="gap-2" onClick={() => setPhase("revealed")}>
              <Eye className="h-4 w-4" />
              {t.selfCheck}
            </Button>
            <Button size="lg" disabled={!typed.trim()} onClick={check}>
              {t.check}
            </Button>
          </>
        )}

        {level > 0 && phase === "revealed" && (
          <>
            <Button size="lg" variant="outline" className="gap-2 border-rose-200 text-rose-700 hover:bg-rose-50" onClick={missLevel}>
              <X className="h-4 w-4" />
              {t.missedIt}
            </Button>
            <Button size="lg" className="gap-2 bg-emerald-600 hover:bg-emerald-700" onClick={succeedLevel}>
              <Check className="h-4 w-4" />
              {t.knewIt}
            </Button>
          </>
        )}

        {phase === "graded" && result && (
          <Button size="lg" onClick={passed ? succeedLevel : missLevel}>
            {t.next}
          </Button>
        )}
      </div>
    </div>
  )
}

type DialogueLine = NonNullable<TextPassage["dialogue"]>[number]

/**
 * A theatre card: the other parts are always shown (they cue you), your
 * lines are masked for the level. Once graded, each of your lines shows
 * which words were missed.
 */
function DialogueView({
  dialogue,
  level,
  phase,
  result,
  seed,
  yourLine,
  onListen,
}: {
  dialogue: DialogueLine[]
  level: Level
  phase: Phase
  result: RecitationResult | null
  seed: number
  yourLine: string
  onListen: (text: string) => void
}) {
  // Graded words, cut back into lines (content = my lines joined).
  const graded: RecitationResult["expected"][] = []
  if (phase === "graded" && result) {
    let at = 0
    for (const d of dialogue) {
      if (!d.mine) continue
      const n = words(d.text).length
      graded.push(result.expected.slice(at, at + n))
      at += n
    }
  }
  let mineIndex = -1

  return (
    <div className="space-y-3">
      {dialogue.map((d, k) => {
        if (!d.mine) {
          return (
            <div key={k} className="rounded-xl border border-amber-200 bg-amber-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-amber-800">{d.speaker}</p>
                <button type="button" onClick={() => onListen(d.text)} className="text-amber-700 hover:text-amber-900" aria-label="▶">
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-0.5 line-clamp-4 whitespace-pre-line text-sm italic text-amber-900">{d.text}</p>
            </div>
          )
        }
        mineIndex++
        const g = graded[mineIndex]
        return (
          <div key={k} className="rounded-xl bg-indigo-50/60 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-indigo-600">
              {d.speaker} · {yourLine}
            </p>
            <p className="mt-0.5 whitespace-pre-line text-lg leading-relaxed text-slate-800">
              {g
                ? g.map((w, i) => (
                    <span key={i} className={w.ok ? "text-emerald-700" : "rounded bg-rose-100 px-0.5 font-semibold text-rose-700"}>
                      {w.word}{" "}
                    </span>
                  ))
                : phase === "revealed" || level === 0
                  ? d.text
                  : level === 3
                    ? <span className="text-slate-300">· · ·</span>
                    : maskPassage(d.text, level, seed * 16 + k).map((tok, i) =>
                        tok.isWord && tok.hidden ? (
                          <span key={i} className="tracking-wider text-indigo-400">{tok.shown}</span>
                        ) : (
                          <span key={i}>{tok.shown}</span>
                        ),
                      )}
            </p>
          </div>
        )
      })}
    </div>
  )
}
