// Memory model behind the V2 "Score Mémoire" and "Keep" (ex-Dose).
// Pure functions, no I/O: testable with `node --experimental-strip-types`.
//
// Each reviewed card is a memory whose recall probability decays with time
// (forgetting curve R = exp(-t / S)). Stability S is derived from the Leitner
// box so that R is 90% when the card becomes due again: a card reviewed on
// time is still known, an overdue one is slowly fading.

import { DEFAULT_TZ, dayKey } from "./day.ts"

export const LEITNER_INTERVAL_DAYS: Record<number, number> = {
  0: 0, 1: 1, 2: 2, 3: 4, 4: 8, 5: 16, 6: 32, 7: 64,
}

/** Cards per daily Keep: short and finite on purpose. */
export const DOSE_SIZE = 12

/** Below this recall probability a memory counts as "erased". */
export const FADED_THRESHOLD = 0.5

const DAY_MS = 86_400_000
const RECALL_AT_DUE = 0.9

export type Stage = "new" | "fragile" | "growing" | "solid" | "engraved"

export interface MemoryCard {
  leitner_box: number
  next_review_at: string | null
  last_reviewed_at: string | null
}

export function stageOf(box: number): Stage {
  if (box <= 0) return "new"
  if (box === 1) return "fragile"
  if (box <= 4) return "growing"
  if (box <= 6) return "solid"
  return "engraved"
}

/** Stability in days: R(interval) = 90%. */
function stabilityDays(box: number): number {
  const interval = LEITNER_INTERVAL_DAYS[box] ?? 1
  return interval / -Math.log(RECALL_AT_DUE)
}

function lastReviewMs(card: MemoryCard): number | null {
  if (card.last_reviewed_at) return new Date(card.last_reviewed_at).getTime()
  // Older rows: infer from the schedule (next = last + interval).
  if (card.next_review_at && card.leitner_box > 0) {
    const interval = LEITNER_INTERVAL_DAYS[card.leitner_box] ?? 1
    return new Date(card.next_review_at).getTime() - interval * DAY_MS
  }
  return null
}

/** Probability (0-1) that the card is recalled at `at`. 0 for never-reviewed cards. */
export function recallProbability(card: MemoryCard, at: Date = new Date()): number {
  if (card.leitner_box <= 0) return 0
  const last = lastReviewMs(card)
  if (last === null) return 0
  const elapsedDays = Math.max(0, (at.getTime() - last) / DAY_MS)
  return Math.exp(-elapsedDays / stabilityDays(card.leitner_box))
}

export interface MemorySnapshot {
  /** "Tu sais N choses": expected number of memories recalled right now. */
  score: number
  /** Memories still alive now that fall under the threshold within 7 days without review. */
  fadingThisWeek: number
  /** Count per stage (new cards included). */
  stages: Record<Stage, number>
}

export function memorySnapshot(cards: MemoryCard[], now: Date = new Date()): MemorySnapshot {
  const inAWeek = new Date(now.getTime() + 7 * DAY_MS)
  const stages: Record<Stage, number> = { new: 0, fragile: 0, growing: 0, solid: 0, engraved: 0 }
  let sum = 0
  let fading = 0
  for (const c of cards) {
    stages[stageOf(c.leitner_box)]++
    const r = recallProbability(c, now)
    sum += r
    if (r >= FADED_THRESHOLD && recallProbability(c, inAWeek) < FADED_THRESHOLD) fading++
  }
  return { score: Math.round(sum), fadingThisWeek: fading, stages }
}

/** Consecutive days (ending today, or yesterday if nothing yet today) with a review, in the user's time zone. */
export function streakDays(reviewDates: string[], now: Date = new Date(), tz: string = DEFAULT_TZ): number {
  const days = new Set(reviewDates.map((d) => dayKey(new Date(d), tz)))
  // Walk back one calendar day at a time (noon avoids DST edges).
  const [y, m, d] = dayKey(now, tz).split("-").map(Number)
  const cursor = new Date(Date.UTC(y, m - 1, d, 12))
  const key = () => cursor.toISOString().slice(0, 10)
  const back = () => cursor.setUTCDate(cursor.getUTCDate() - 1)
  if (!days.has(key())) back()
  // Weekly joker: one missed day per 7 days does not break the streak,
  // as long as the day before it was active. Missed days don't count.
  let streak = 0
  let walked = 0
  let lastJoker = -Infinity
  for (;;) {
    if (days.has(key())) {
      streak++
    } else {
      back()
      walked++
      const canJoker = walked - lastJoker >= STREAK_JOKER_EVERY && days.has(key())
      if (!canJoker) break
      lastJoker = walked
      continue
    }
    back()
    walked++
  }
  return streak
}

/** One missed day is forgiven per this many days. */
export const STREAK_JOKER_EVERY = 7

/**
 * Is memory getting better? Accuracy over the last 30 days against the
 * 30 days before. Null until both periods have enough reviews to mean
 * something.
 */
export function accuracyTrend(
  rows: { reviewed_at: string; ok: boolean }[],
  now: Date = new Date(),
  minPerPeriod = 20,
): { current: number; previous: number; delta: number } | null {
  const DAY = 86400000
  const t = now.getTime()
  const cur = rows.filter((r) => t - new Date(r.reviewed_at).getTime() < 30 * DAY)
  const prev = rows.filter((r) => {
    const age = t - new Date(r.reviewed_at).getTime()
    return age >= 30 * DAY && age < 60 * DAY
  })
  if (cur.length < minPerPeriod || prev.length < minPerPeriod) return null
  const pct = (xs: typeof rows) => Math.round((100 * xs.filter((x) => x.ok).length) / xs.length)
  const current = pct(cur)
  const previous = pct(prev)
  return { current, previous, delta: current - previous }
}
