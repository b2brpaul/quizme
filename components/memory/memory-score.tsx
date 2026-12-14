import type { MemorySnapshot, Stage } from "@/lib/memory"

const STAGE_ORDER: Stage[] = ["fragile", "growing", "solid", "engraved", "new"]
const STAGE_COLOR: Record<Stage, string> = {
  new: "bg-slate-300",
  fragile: "bg-rose-400",
  growing: "bg-amber-400",
  solid: "bg-emerald-500",
  engraved: "bg-indigo-600",
}

interface Labels {
  scoreTitle: string
  scoreSub: string
  fading: string
  fadingSingular: string
  noneFading: string
  stagesTitle: string
  stages: Record<Stage, string>
}

/** Score Mémoire hero: "Tu sais N choses", the forgetting forecast, and memory stages. */
export function MemoryScore({
  snapshot,
  labels,
  compact = false,
}: {
  snapshot: MemorySnapshot
  labels: Labels
  compact?: boolean
}) {
  const total = Object.values(snapshot.stages).reduce((a, b) => a + b, 0)
  const fadingText =
    snapshot.fadingThisWeek === 0
      ? labels.noneFading
      : snapshot.fadingThisWeek === 1
        ? labels.fadingSingular
        : labels.fading.replace("{n}", String(snapshot.fadingThisWeek))

  return (
    <div className="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-5 space-y-4 w-full">
      <div>
        <p className="text-3xl font-bold text-indigo-700">
          🧠 {labels.scoreTitle.replace("{n}", String(snapshot.score))}
        </p>
        {!compact && <p className="text-sm text-muted-foreground mt-1">{labels.scoreSub}</p>}
        <p
          className={`text-sm font-medium mt-2 ${
            snapshot.fadingThisWeek > 0 ? "text-rose-600" : "text-emerald-700"
          }`}
        >
          {fadingText}
        </p>
      </div>

      {total > 0 && (
        <div className="space-y-2">
          {!compact && <p className="text-sm font-semibold">{labels.stagesTitle}</p>}
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
            {STAGE_ORDER.map((s) =>
              snapshot.stages[s] > 0 ? (
                <div
                  key={s}
                  className={STAGE_COLOR[s]}
                  style={{ width: `${(100 * snapshot.stages[s]) / total}%` }}
                  title={`${labels.stages[s]} : ${snapshot.stages[s]}`}
                />
              ) : null
            )}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {STAGE_ORDER.map((s) => (
              <span key={s} className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${STAGE_COLOR[s]}`} />
                {labels.stages[s]} {snapshot.stages[s]}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
