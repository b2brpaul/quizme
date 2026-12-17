import type { Dictionary } from "@/lib/i18n"

type T = Dictionary["parCoeur"]

export function tomorrowLabel(t: T, n: number) {
  return n === 0 ? t.tomorrowNone : n === 1 ? t.tomorrowOne : t.tomorrowN.replace("{n}", String(n))
}

export function forecastLabel(t: T, f: { daysNeeded: number; marginDays: number | null }) {
  if (f.daysNeeded === 0) return t.readyAll
  if (f.marginDays === null) return t.readyIn.replace("{n}", String(f.daysNeeded))
  if (f.marginDays > 0) return t.readyAt.replace("{n}", String(f.marginDays))
  if (f.marginDays === 0) return t.readyOnDay
  return t.readyLate
}
