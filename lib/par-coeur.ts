// Mode Par cœur: learn one text word for word before a dated day J.
// Pure functions, no I/O: testable with `node --experimental-strip-types`.
//
// A text is split into short passages. Each passage is a Leitner "card"
// whose expected answer is exact, practised through 4 levels of
// progressive erasure: read → 1 word in 4 hidden → first letters → blank page.

import { LEITNER_INTERVAL_DAYS, recallProbability } from "./memory.ts"
import { DEFAULT_TZ, dayKey, daysBetween, endOfDay, isDueToday } from "./day.ts"

const DAY_MS = 86_400_000

/** Target size of a passage, in words. Short enough to recite in one breath. */
export const PASSAGE_TARGET_WORDS = 30
export const PASSAGE_MAX_WORDS = 45

/** Minimum new passages introduced per day, so the start never feels empty. */
export const MIN_NEW_PER_DAY = 2

/** Most passages in one Keep: a Keep stays a few minutes long. The rest waits for "Encore un Keep". */
export const KEEP_SIZE = 10

/** Recitation accuracy needed to pass the blank-page level. */
export const PASS_ACCURACY = 0.9

export type Level = 0 | 1 | 2 | 3
export const LEVELS: Level[] = [0, 1, 2, 3]

export interface PassageState {
  leitner_box: number
  next_review_at: string | null
  last_reviewed_at: string | null
}

// ------------------------------------------------------------------
// Splitting
// ------------------------------------------------------------------

function wordCount(s: string): number {
  return s.split(/\s+/).filter(Boolean).length
}

/** Split a paragraph into sentences, keeping the punctuation. */
function sentences(paragraph: string): string[] {
  const parts = paragraph.match(/[^.!?…]+(?:[.!?…]+["»”’)]*\s*|$)/g) ?? [paragraph]
  return parts.map((s) => s.trim()).filter(Boolean)
}

/** Hard-split an over-long sentence on commas/semicolons, then on words. */
function splitLong(sentence: string): string[] {
  if (wordCount(sentence) <= PASSAGE_MAX_WORDS) return [sentence]
  const out: string[] = []
  let cur = ""
  for (const chunk of sentence.split(/(?<=[,;:])\s+/)) {
    const next = cur ? `${cur} ${chunk}` : chunk
    if (cur && wordCount(next) > PASSAGE_TARGET_WORDS) {
      out.push(cur)
      cur = chunk
    } else {
      cur = next
    }
  }
  if (cur) out.push(cur)
  // A single chunk can still be too long (no punctuation): cut on words.
  return out.flatMap((p) => {
    const words = p.split(/\s+/).filter(Boolean)
    if (words.length <= PASSAGE_MAX_WORDS) return [p]
    const res: string[] = []
    for (let i = 0; i < words.length; i += PASSAGE_TARGET_WORDS) {
      res.push(words.slice(i, i + PASSAGE_TARGET_WORDS).join(" "))
    }
    return res
  })
}

/**
 * Split a text into passages: paragraphs first (blank lines), then
 * sentences grouped up to ~30 words. Line breaks inside a paragraph
 * (verse, dialogue) are kept.
 */
export function splitPassages(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, "\n").trim()
  if (!normalized) return []
  const paragraphs = normalized.split(/\n\s*\n+/).map((p) => p.trim()).filter(Boolean)
  const passages: string[] = []

  for (const para of paragraphs) {
    // Verse or dialogue: group whole lines.
    const lines = para.split("\n").map((l) => l.trim()).filter(Boolean)
    if (lines.length > 1) {
      let cur: string[] = []
      for (const line of lines) {
        if (cur.length && wordCount([...cur, line].join(" ")) > PASSAGE_TARGET_WORDS) {
          passages.push(cur.join("\n"))
          cur = []
        }
        if (wordCount(line) > PASSAGE_MAX_WORDS) {
          passages.push(...splitLong(line))
        } else {
          cur.push(line)
        }
      }
      if (cur.length) passages.push(cur.join("\n"))
      continue
    }

    // Prose: group sentences.
    let cur = ""
    for (const s of sentences(para).flatMap(splitLong)) {
      const next = cur ? `${cur} ${s}` : s
      if (cur && wordCount(next) > PASSAGE_TARGET_WORDS) {
        passages.push(cur)
        cur = s
      } else {
        cur = next
      }
    }
    if (cur) passages.push(cur)
  }
  return passages
}

// ------------------------------------------------------------------
// Masking
// ------------------------------------------------------------------

export interface Token {
  /** The word or the separator, exactly as written. */
  text: string
  isWord: boolean
  /** What to display at this level. */
  shown: string
  hidden: boolean
}

const WORD_RE = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu

/**
 * Tokenize a passage and mask it for a level.
 * 0: full text · 1: one word in four hidden · 2: first letter only · 3: blank.
 */
export function maskPassage(passage: string, level: Level, seed = 0): Token[] {
  const tokens: Token[] = []
  let last = 0
  let wordIndex = 0
  for (const m of passage.matchAll(WORD_RE)) {
    const start = m.index ?? 0
    if (start > last) {
      const sep = passage.slice(last, start)
      tokens.push({ text: sep, isWord: false, shown: level === 3 ? sep.replace(/[^\n]/g, "") || " " : sep, hidden: false })
    }
    const word = m[0]
    let shown = word
    let hidden = false
    if (level === 1 && (wordIndex + seed) % 4 === 3) {
      shown = "_".repeat(Math.max(3, word.length))
      hidden = true
    } else if (level === 2) {
      shown = word[0] + "_".repeat(Math.max(0, word.length - 1))
      hidden = word.length > 1
    } else if (level === 3) {
      shown = ""
      hidden = true
    }
    tokens.push({ text: word, isWord: true, shown, hidden })
    wordIndex++
    last = start + word.length
  }
  if (last < passage.length) {
    const sep = passage.slice(last)
    tokens.push({ text: sep, isWord: false, shown: level === 3 ? "" : sep, hidden: false })
  }
  return tokens
}

// ------------------------------------------------------------------
// Recitation check
// ------------------------------------------------------------------

export function normalizeWord(w: string): string {
  return w
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’]/g, "'")
    .replace(/[^\p{L}\p{N}']/gu, "")
}

export function words(s: string): string[] {
  return (s.match(WORD_RE) ?? []).map((w) => w)
}

export interface RecitationResult {
  /** Share of expected words recited in the right order (0-1). */
  accuracy: number
  /** Each expected word, with whether it was found. */
  expected: { word: string; ok: boolean }[]
  /** Recited words that are not in the text (added or changed). */
  extra: number
}

/**
 * Compare a recitation with the expected passage, word by word, ignoring
 * case, accents and punctuation (longest common subsequence).
 */
export function compareRecitation(expectedText: string, given: string): RecitationResult {
  const exp = words(expectedText)
  const giv = words(given)
  const a = exp.map(normalizeWord)
  const b = giv.map(normalizeWord)
  const n = a.length
  const m = b.length
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const ok = new Array(n).fill(false)
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ok[i] = true
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++
    } else {
      j++
    }
  }
  const matched = dp[0][0]
  return {
    accuracy: n === 0 ? 1 : matched / n,
    expected: exp.map((word, k) => ({ word, ok: ok[k] })),
    extra: m - matched,
  }
}

// ------------------------------------------------------------------
// Scheduling towards day J
// ------------------------------------------------------------------

/** Whole calendar days from today (in the user's time zone) to the target date (YYYY-MM-DD). */
export function daysUntil(targetDate: string | null, now: Date = new Date(), tz: string = DEFAULT_TZ): number | null {
  if (!targetDate) return null
  return daysBetween(targetDate, now, tz)
}

/**
 * New passages to introduce today so that everything has been seen
 * two days before J (one day of margin plus the full rehearsal).
 */
export function newPerDay(remainingNew: number, daysLeft: number | null): number {
  if (remainingNew <= 0) return 0
  if (daysLeft === null) return Math.min(remainingNew, Math.max(MIN_NEW_PER_DAY, 3))
  const learningDays = Math.max(1, daysLeft - 1)
  return Math.min(remainingNew, Math.max(MIN_NEW_PER_DAY, Math.ceil(remainingNew / learningDays)))
}

/** Level a passage starts at in a Keep, from its Leitner box. */
export function startLevel(box: number): Level {
  if (box <= 0) return 0
  if (box <= 2) return 2
  return 3
}

/**
 * Next review after a success. Uses the Leitner interval of the new box,
 * capped so that a passage is always seen again before day J.
 */
export function nextReviewAt(newBox: number, daysLeft: number | null, now: Date = new Date()): Date {
  let days = LEITNER_INTERVAL_DAYS[newBox] ?? 1
  if (daysLeft !== null && daysLeft > 1) days = Math.min(days, daysLeft - 1)
  days = Math.max(1, days)
  return new Date(now.getTime() + days * DAY_MS)
}

/** Confidence cap per box: a passage seen once is not "known" yet. */
const BOX_CAP: Record<number, number> = { 0: 0, 1: 0.5, 2: 0.75 }

/** "Je connais 87 % de mon texte": mean of capped recall over passages, 0-100. */
export function textMastery(passages: PassageState[], now: Date = new Date()): number {
  if (passages.length === 0) return 0
  let sum = 0
  for (const p of passages) {
    const r = recallProbability(p, now)
    sum += Math.min(r, BOX_CAP[p.leitner_box] ?? 1)
  }
  return Math.round((sum / passages.length) * 100)
}

export interface DosePlan<T> {
  review: T[]
  fresh: T[]
}

type PlannedPassage = PassageState & { position: number; review_count?: number }

/** Passages seen for the first time today (one review, today). */
function introducedToday(p: PlannedPassage, now: Date, tz: string): boolean {
  return (
    p.leitner_box > 0 &&
    (p.review_count ?? 0) <= 1 &&
    !!p.last_reviewed_at &&
    dayKey(new Date(p.last_reviewed_at), tz) === dayKey(now, tz)
  )
}

/**
 * Today's Keep for one text: passages due today (most overdue first) plus
 * the new passages scheduled for today, in text order. New passages
 * already introduced today count against today's quota, so a finished
 * Keep stays finished until tomorrow.
 */
export function planDose<T extends PlannedPassage>(
  passages: T[],
  targetDate: string | null,
  now: Date = new Date(),
  tz: string = DEFAULT_TZ,
): DosePlan<T> {
  const daysLeft = daysUntil(targetDate, now, tz)
  const review = passages
    .filter((p) => p.leitner_box > 0 && isDueToday(p.next_review_at, now, tz))
    .sort((x, y) => new Date(x.next_review_at!).getTime() - new Date(y.next_review_at!).getTime())
  const unseen = passages.filter((p) => p.leitner_box === 0).sort((x, y) => x.position - y.position)
  const doneToday = passages.filter((p) => introducedToday(p, now, tz)).length
  const quota = Math.max(0, newPerDay(unseen.length + doneToday, daysLeft) - doneToday)
  const fresh = unseen.slice(0, quota)
  return { review, fresh }
}

/** Passages left to do today across every Keep of this text. */
export function planSize(plan: DosePlan<unknown>): number {
  return plan.review.length + plan.fresh.length
}

/** One Keep: reviews first (they fade), then new passages, at most KEEP_SIZE. */
export function keepQueue<T>(plan: DosePlan<T>, size: number = KEEP_SIZE): T[] {
  return [...plan.review, ...plan.fresh].slice(0, size)
}

// ------------------------------------------------------------------
// Theatre: script parsing, roles, cues
// ------------------------------------------------------------------

export interface ScriptLine {
  /** Character name, or "" for a stage direction. */
  speaker: string
  text: string
}

const NAME = "[\\p{Lu}][\\p{Lu}\\p{M}' .\\-]{0,40}?"
const UPPER_WITH_TEXT = new RegExp(`^(${NAME})\\s*(?:[:.,]\\s*[-–—]?|\\s[-–—])\\s*(.+)$`, "u")
const ANY_WITH_COLON = /^([\p{L}][\p{L}\p{M}' .\-]{0,30}?)\s*:\s*(.+)$/u
const UPPER_ALONE = new RegExp(`^(${NAME})\\s*[:.]?$`, "u")

function cleanName(name: string): string {
  return name.replace(/[.\s]+$/, "").trim().toUpperCase()
}

function isUpperName(s: string): boolean {
  const letters = s.replace(/[^\p{L}]/gu, "")
  return letters.length >= 2 && letters === letters.toUpperCase()
}

/**
 * Parse a play written as "NAME : line", "NAME. line" or a NAME alone on
 * its line followed by the speech. Lines in parentheses are stage directions.
 */
export function parseScript(text: string): ScriptLine[] {
  const out: ScriptLine[] = []
  let current: ScriptLine | null = null
  const push = (l: ScriptLine) => {
    out.push(l)
    current = l.speaker ? l : null
  }
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    // "NAME (au public) : text" -> "NAME : (au public) text"
    const line = raw.trim().replace(NAME_WITH_DIRECTION, "$1$3 ($2)")
    if (!line) continue
    if (/^(acte|act|sc[eè]ne|scene|tableau|prologue|[ée]pilogue)\b/iu.test(line) && line.length <= 60) {
      out.push({ speaker: "", text: line })
      current = null
      continue
    }
    if (/^[([].*[)\]]$/.test(line)) {
      out.push({ speaker: "", text: line.replace(/^[([]\s*|\s*[)\]]$/g, "") })
      continue
    }
    let m = line.match(UPPER_WITH_TEXT)
    if (m && isUpperName(m[1])) {
      push({ speaker: cleanName(m[1]), text: m[2].trim() })
      continue
    }
    m = line.match(UPPER_ALONE)
    if (m && isUpperName(m[1]) && m[1].replace(/[^\p{L}]/gu, "").length <= 30) {
      push({ speaker: cleanName(m[1]), text: "" })
      continue
    }
    m = line.match(ANY_WITH_COLON)
    if (m && m[1].split(/\s+/).length <= 3) {
      push({ speaker: cleanName(m[1]), text: m[2].trim() })
      continue
    }
    const cur = current as ScriptLine | null
    if (cur) {
      cur.text = cur.text ? `${cur.text}\n${line}` : line
    } else {
      out.push({ speaker: "", text: line })
    }
  }
  return separateDirections(out.filter((l) => l.text.trim()))
}

const NAME_WITH_DIRECTION = /^(\p{Lu}[\p{Lu}\p{M}' .\-]{0,40}?)\s*\(([^)]{1,60})\)\s*([:.,–—-])/u
const LEADING_DIRECTION =
  /^(?:au public|à part|en aparté|aparté|seule?|bas|tout bas|à voix basse|haut|riant|en riant|souriant|pleurant|ironique|il sort|elle sort|ils sortent|elles sortent|à (?:l'|la |le |les )?\p{Lu}[\p{L}'’-]*)\s*[.,:–—-]\s*/iu

/**
 * Stage directions inside a speech ("(au public)", "[il sort]", a leading
 * "À part." or "à Roxane,") are not words to learn: take them out of the
 * speech and keep them as separate direction lines just before it.
 */
export function splitDirections(text: string): { speech: string; directions: string[] } {
  const directions: string[] = []
  let speech = text.replace(/\s*[([]([^)\]]{1,120})[)\]]\s*/g, (_, d: string) => {
    directions.push(d.trim())
    return " "
  })
  const lead = speech.trimStart().match(LEADING_DIRECTION)
  if (lead && speech.trim().length > lead[0].length) {
    directions.unshift(lead[0].replace(/[\s.,:–—-]+$/, "").trim())
    speech = speech.trimStart().slice(lead[0].length)
  }
  speech = speech.replace(/[ \t]{2,}/g, " ").replace(/ *\n */g, "\n").trim()
  return { speech, directions }
}

/** Move stage directions out of every speech (also used on AI results). */
export function separateDirections(lines: ScriptLine[]): ScriptLine[] {
  const out: ScriptLine[] = []
  for (const l of lines) {
    if (!l.speaker) {
      out.push(l)
      continue
    }
    const { speech, directions } = splitDirections(l.text)
    if (directions.length) out.push({ speaker: "", text: directions.join(" ; ") })
    if (speech) out.push({ speaker: l.speaker, text: speech })
  }
  return out
}

/** Characters by number of lines, most talkative first. */
export function listCharacters(lines: ScriptLine[]): string[] {
  const counts = new Map<string, number>()
  for (const l of lines) if (l.speaker) counts.set(l.speaker, (counts.get(l.speaker) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name)
}

/** Render a script back to editable text ("NAME : line"). */
export function scriptToText(lines: ScriptLine[]): string {
  return lines
    .map((l) => (l.speaker ? `${l.speaker} : ${l.text}` : `(${l.text})`))
    .join("\n\n")
}

export interface TheatrePassage {
  content: string
  cue: string | null
  cue_speaker: string | null
}

/**
 * The character's lines become passages; each one carries its cue
 * (the line spoken just before). Long speeches are split, and the
 * following chunks get the previous chunk as cue.
 */
export function buildTheatrePassages(lines: ScriptLine[], character: string): TheatrePassage[] {
  const out: TheatrePassage[] = []
  let prev: ScriptLine | null = null
  for (const l of lines) {
    if (l.speaker === character) {
      const chunks = splitPassages(l.text)
      chunks.forEach((chunk, i) => {
        out.push(
          i === 0
            ? { content: chunk, cue: prev?.text ?? null, cue_speaker: prev?.speaker || null }
            : { content: chunk, cue: chunks[i - 1], cue_speaker: character },
        )
      })
    }
    if (l.speaker) prev = l
  }
  return out
}

// ------------------------------------------------------------------
// Theatre: dialogue sequences (one card = a short exchange)
// ------------------------------------------------------------------

export interface DialogueItem {
  speaker: string
  text: string
  mine: boolean
}

export interface TheatreSequence extends TheatrePassage {
  dialogue: DialogueItem[]
}

export const SEQUENCE_MAX_LINES = 5
export const SEQUENCE_MAX_WORDS = 60

export const isHeading = (t: string) => /^(acte|act|sc[eè]ne|scene|tableau|prologue|[ée]pilogue)\b/iu.test(t)

/**
 * Group the character's lines into short dialogue sequences (about 5 of
 * their lines or 60 words), each one with the cue before every line.
 * A long speech gets its own sequences. Scene changes close a sequence.
 */
export function buildTheatreSequences(
  lines: ScriptLine[],
  character: string,
  maxLines = SEQUENCE_MAX_LINES,
  maxWords = SEQUENCE_MAX_WORDS,
): TheatreSequence[] {
  const out: TheatreSequence[] = []
  let items: DialogueItem[] = []
  let myLines = 0
  let myWords = 0
  let pending: ScriptLine | null = null

  const close = () => {
    if (myLines > 0) {
      const first = items[0]
      out.push({
        content: items.filter((i) => i.mine).map((i) => i.text).join("\n"),
        cue: first && !first.mine ? first.text : null,
        cue_speaker: first && !first.mine ? first.speaker : null,
        dialogue: items,
      })
    }
    items = []
    myLines = 0
    myWords = 0
  }

  for (const l of lines) {
    if (!l.speaker) {
      if (isHeading(l.text)) {
        close()
        pending = null
      }
      continue
    }
    if (l.speaker !== character) {
      pending = l
      continue
    }
    const words = wordCount(l.text)
    if (words > maxWords) {
      // A long speech: its own sequences, chunk by chunk.
      close()
      const chunks = splitPassages(l.text)
      chunks.forEach((chunk, i) => {
        const cue = i === 0 ? pending : { speaker: character, text: chunks[i - 1] }
        const dialogue: DialogueItem[] = [
          ...(cue ? [{ speaker: cue.speaker, text: cue.text, mine: i > 0 }] : []),
          { speaker: character, text: chunk, mine: true },
        ]
        out.push({ content: chunk, cue: cue?.text ?? null, cue_speaker: cue?.speaker ?? null, dialogue: i > 0 ? dialogue.map((d, k) => (k === 0 ? { ...d, mine: false } : d)) : dialogue })
      })
      pending = null
      continue
    }
    if (myLines > 0 && myWords + words > maxWords) close()
    if (pending) items.push({ speaker: pending.speaker, text: pending.text, mine: false })
    items.push({ speaker: character, text: l.text, mine: true })
    myLines++
    myWords += words
    pending = null
    if (myLines >= maxLines) close()
  }
  close()
  return out
}

/** Where a rehearsal can start: the beginning, each scene heading, each of my lines. */
export interface RehearsalStart {
  index: number
  kind: "start" | "scene" | "line"
  label: string
  /** For "line": 1-based number among my lines. */
  n?: number
}

export function rehearsalStarts(lines: ScriptLine[], me: string): RehearsalStart[] {
  const out: RehearsalStart[] = [{ index: 0, kind: "start", label: "" }]
  let mine = 0
  lines.forEach((l, i) => {
    if (!l.speaker && isHeading(l.text)) {
      if (i > 0) out.push({ index: i, kind: "scene", label: l.text.trim() })
    } else if (l.speaker === me) {
      mine += 1
      const ws = l.text.split(/\s+/).filter(Boolean)
      const label = ws.slice(0, 6).join(" ") + (ws.length > 6 ? "…" : "")
      out.push({ index: i, kind: "line", label, n: mine })
    }
  })
  return out
}

/**
 * Start a little before the chosen line so the user hears the cue:
 * back up to the previous spoken line that is not theirs, unless a scene
 * heading comes first.
 */
export function withCue(lines: ScriptLine[], index: number, me: string): number {
  for (let i = index - 1; i >= 0; i--) {
    const l = lines[i]
    if (!l.speaker) {
      if (isHeading(l.text)) return index
      continue
    }
    return l.speaker === me ? index : i
  }
  return index
}

// ------------------------------------------------------------------
// Daily loop: tomorrow's Keep and the "ready" forecast
// ------------------------------------------------------------------

/** Passages planned for tomorrow, with today's progress applied. */
export function tomorrowSize<T extends PlannedPassage>(
  passages: T[],
  targetDate: string | null,
  now: Date = new Date(),
  tz: string = DEFAULT_TZ,
): number {
  const tomorrow = new Date(endOfDay(now, tz).getTime() + 60 * 60 * 1000)
  return planSize(planDose(passages, targetDate, tomorrow, tz))
}

/**
 * When every passage will have been learned at today's pace.
 * `daysNeeded`: days from today until all passages are introduced, plus
 * one day for a first review of the last ones. `marginDays`: days left
 * before J at that point (negative: late), null without a date.
 */
export function readyForecast(
  passages: PassageState[],
  targetDate: string | null,
  now: Date = new Date(),
  tz: string = DEFAULT_TZ,
): { daysNeeded: number; marginDays: number | null } {
  const daysLeft = daysUntil(targetDate, now, tz)
  const unseen = passages.filter((p) => p.leitner_box === 0).length
  const perDay = Math.max(1, newPerDay(unseen, daysLeft))
  const daysNeeded = unseen === 0 ? 0 : Math.ceil(unseen / perDay) + 1
  return { daysNeeded, marginDays: daysLeft === null ? null : daysLeft - daysNeeded }
}
