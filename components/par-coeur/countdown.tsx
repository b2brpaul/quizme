import { cn } from "@/lib/utils"

/** "J-12" badge. Pure presentational: labels come from the caller's dict. */
export function Countdown({
  daysLeft,
  labels,
  className,
}: {
  daysLeft: number | null
  labels: { daysLeft: string; dayJ: string; dayPast: string; noDate: string }
  className?: string
}) {
  let text = labels.noDate
  let tone = "bg-slate-100 text-slate-600"
  if (daysLeft !== null) {
    if (daysLeft > 0) {
      text = labels.daysLeft.replace("{n}", String(daysLeft))
      tone = daysLeft <= 3 ? "bg-rose-100 text-rose-700" : daysLeft <= 10 ? "bg-amber-100 text-amber-800" : "bg-indigo-100 text-indigo-700"
    } else if (daysLeft === 0) {
      text = labels.dayJ
      tone = "bg-rose-600 text-white"
    } else {
      text = labels.dayPast
    }
  }
  return (
    <span className={cn("inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1 text-sm font-bold tabular-nums", tone, className)}>
      {text}
    </span>
  )
}

/** Horizontal "% su" gauge. */
export function MasteryBar({ value, className }: { value: number; className?: string }) {
  const color = value >= 90 ? "bg-emerald-500" : value >= 50 ? "bg-indigo-500" : "bg-amber-400"
  return (
    <div className={cn("h-2.5 w-full rounded-full bg-slate-100 overflow-hidden", className)}>
      <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${Math.max(2, value)}%` }} />
    </div>
  )
}
