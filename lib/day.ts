// Calendar days in the user's time zone. Pure functions, no I/O.
//
// Reviews fall due on a calendar day, not at the hour of the last review:
// a passage practised at 9 pm is due "tomorrow", so it shows up in the
// morning instead of appearing out of nowhere at 9 pm the next evening.

export const TZ_COOKIE = "qm_tz"
export const DEFAULT_TZ = "Europe/Paris"

/** A valid IANA time zone, or the default. */
export function safeTimeZone(tz: string | null | undefined): string {
  if (!tz) return DEFAULT_TZ
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz })
    return tz
  } catch {
    return DEFAULT_TZ
  }
}

/** "YYYY-MM-DD" of `date` in the time zone. */
export function dayKey(date: Date, tz: string = DEFAULT_TZ): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ""
  return `${get("year")}-${get("month")}-${get("day")}`
}

/** Offset (ms) of the time zone from UTC at `date`. */
function offsetMs(date: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date)
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  const asUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"))
  return asUtc - Math.floor(date.getTime() / 1000) * 1000
}

/** Last millisecond of the local day that contains `now`. */
export function endOfDay(now: Date, tz: string = DEFAULT_TZ): Date {
  const [y, m, d] = dayKey(now, tz).split("-").map(Number)
  const nextMidnightUtc = Date.UTC(y, m - 1, d + 1)
  // Local midnight = UTC midnight minus the offset (re-checked at that instant for DST days).
  let t = nextMidnightUtc - offsetMs(new Date(nextMidnightUtc), tz)
  t = nextMidnightUtc - offsetMs(new Date(t), tz)
  return new Date(t - 1)
}

/** Is the item due today (any time up to the end of the local day)? */
export function isDueToday(nextReviewAt: string | null | undefined, now: Date, tz: string = DEFAULT_TZ): boolean {
  if (!nextReviewAt) return false
  return new Date(nextReviewAt).getTime() <= endOfDay(now, tz).getTime()
}

/** Whole calendar days from today (local) to a "YYYY-MM-DD" date. */
export function daysBetween(targetDate: string, now: Date, tz: string = DEFAULT_TZ): number {
  const [ty, tm, td] = targetDate.split("-").map(Number)
  const [y, m, d] = dayKey(now, tz).split("-").map(Number)
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(y, m - 1, d)) / 86_400_000)
}
