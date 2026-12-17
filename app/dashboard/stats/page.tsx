import { redirect } from "next/navigation"
import { isDueToday } from "@/lib/day"
import { getTimeZone } from "@/lib/day-server"
import type { Card } from "@/types"
import { createClient } from "@/lib/supabase/server"
import { getI18n } from "@/lib/i18n/server"
import { memorySnapshot, streakDays } from "@/lib/memory"
import { MemoryScore } from "@/components/memory/memory-score"

export async function generateMetadata() {
  const { dict } = await getI18n()
  const tz = await getTimeZone()
  return { title: dict.stats.metaTitle }
}

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export default async function StatsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { dict } = await getI18n()
  const tz = await getTimeZone()
  const now = new Date()
  const cutoff30 = new Date(now.getTime() - 30 * 86400000)

  const [cardsRes, historyRes, foldersRes] = await Promise.all([
    supabase
      .from("cards")
      .select("id, folder_id, leitner_box, next_review_at, last_reviewed_at")
      .eq("user_id", user.id)
      .is("archived_at", null),
    supabase
      .from("review_history")
      .select("card_id, is_correct, reviewed_at")
      .order("reviewed_at", { ascending: false })
      .limit(2000),
    supabase.from("folders").select("id, name").eq("user_id", user.id),
  ])

  const cards = cardsRes.data ?? []
  const history = historyRes.data ?? []
  const folders = foldersRes.data ?? []

  // --- Core numbers ---
  const totalCards = cards.length
  const dueToday = cards.filter(
    (c) => isDueToday(c.next_review_at, now, tz)
  ).length
  const mastered = cards.filter((c) => c.leitner_box === 7).length

  // --- Streak (consecutive days with at least one review) ---
  const streak = streakDays(history.map((h) => h.reviewed_at), now)

  // --- Score Mémoire (V2) ---
  const memory = memorySnapshot(cards, now)

  // --- 30-day accuracy and volume ---
  const recent = history.filter((h) => new Date(h.reviewed_at) >= cutoff30)
  const reviews30 = recent.length
  const accuracy30 =
    reviews30 > 0
      ? Math.round((100 * recent.filter((h) => h.is_correct).length) / reviews30)
      : null

  // --- Heatmap: last 84 days ---
  const perDay = new Map<string, number>()
  for (const h of history) {
    const k = dayKey(new Date(h.reviewed_at))
    perDay.set(k, (perDay.get(k) ?? 0) + 1)
  }
  const heatDays: { date: string; count: number }[] = []
  for (let i = 83; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000)
    heatDays.push({ date: dayKey(d), count: perDay.get(dayKey(d)) ?? 0 })
  }
  const maxHeat = Math.max(1, ...heatDays.map((d) => d.count))

  // --- Box distribution ---
  const boxDist = [0, 1, 2, 3, 4, 5, 6, 7].map(
    (b) => cards.filter((c) => c.leitner_box === b).length
  )
  const maxBox = Math.max(1, ...boxDist)

  // --- Per-folder accuracy (30 days) ---
  const cardById = new Map<string, Card>(cards.map((c) => [c.id, c] as [string, Card]))
  const folderStats = folders
    .map((f) => {
      const revs = recent.filter(
        (h) => cardById.get(h.card_id)?.folder_id === f.id
      )
      return {
        name: f.name,
        total: revs.length,
        accuracy:
          revs.length > 0
            ? Math.round((100 * revs.filter((r) => r.is_correct).length) / revs.length)
            : null,
      }
    })
    .filter((s) => s.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)

  const heatColor = (count: number) => {
    if (count === 0) return "bg-slate-100"
    const ratio = count / maxHeat
    if (ratio > 0.66) return "bg-indigo-600"
    if (ratio > 0.33) return "bg-indigo-400"
    return "bg-indigo-200"
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{dict.stats.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {dict.stats.subtitle}
        </p>
      </div>

      <MemoryScore snapshot={memory} labels={dict.memory} />

      {/* Top metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-3xl font-bold text-orange-600">🔥 {streak}</p>
          <p className="text-xs text-muted-foreground mt-1 font-medium">
            {streak === 1 ? dict.stats.streakSingular : dict.stats.streakPlural}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-3xl font-bold">
            {accuracy30 !== null ? `${accuracy30}%` : "—"}
          </p>
          <p className="text-xs text-muted-foreground mt-1 font-medium">
            {dict.stats.accuracyLabel}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-3xl font-bold">{reviews30}</p>
          <p className="text-xs text-muted-foreground mt-1 font-medium">
            {dict.stats.reviewsLabel}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-3xl font-bold text-indigo-600">
            {mastered}
            <span className="text-base text-muted-foreground font-medium">
              {" "}/ {totalCards}
            </span>
          </p>
          <p className="text-xs text-muted-foreground mt-1 font-medium">
            {dict.stats.masteredLabel}
          </p>
        </div>
      </div>

      {/* Due today banner */}
      <div
        className={`rounded-xl border p-5 flex items-center justify-between ${
          dueToday > 0
            ? "border-indigo-200 bg-indigo-50"
            : "border-green-200 bg-green-50"
        }`}
      >
        <div>
          <p className="font-semibold">
            {dueToday > 0 ? dict.stats.dueToday.replace("{n}", String(dueToday)) : dict.stats.allCaughtUp}
          </p>
          <p className="text-sm text-muted-foreground">
            {dueToday > 0 ? dict.stats.keepStreak : dict.stats.comeBack}
          </p>
        </div>
        <a
          href="/dashboard/train"
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
        >
          {dict.stats.trainNow}
        </a>
      </div>

      {/* Heatmap */}
      <div className="rounded-xl border border-border bg-card p-5">
        <p className="text-sm font-semibold mb-4">{dict.stats.heatmapTitle}</p>
        <div className="flex flex-wrap gap-1">
          {heatDays.map((d) => (
            <div
              key={d.date}
              title={`${d.date}: ${d.count} ${dict.stats.reviewWord}`}
              className={`w-4 h-4 rounded-sm ${heatColor(d.count)}`}
            />
          ))}
        </div>
        <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground">
          <span>{dict.stats.less}</span>
          <span className="w-4 h-4 rounded-sm bg-slate-100" />
          <span className="w-4 h-4 rounded-sm bg-indigo-200" />
          <span className="w-4 h-4 rounded-sm bg-indigo-400" />
          <span className="w-4 h-4 rounded-sm bg-indigo-600" />
          <span>{dict.stats.more}</span>
        </div>
      </div>

      {/* Box distribution */}
      <div className="rounded-xl border border-border bg-card p-5">
        <p className="text-sm font-semibold mb-4">
          {dict.stats.boxesTitle}
        </p>
        <div className="flex items-end gap-2 h-32">
          {boxDist.map((count, box) => (
            <div key={box} className="flex flex-col items-center gap-1 flex-1">
              <span className="text-xs font-medium text-muted-foreground">
                {count}
              </span>
              <div
                className="w-full rounded-t-md bg-indigo-500/80"
                style={{ height: `${Math.max(4, (count / maxBox) * 100)}%` }}
              />
              <span className="text-[10px] text-muted-foreground">
                {box === 7 ? "🏆" : `B${box}`}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Per-folder accuracy */}
      {folderStats.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5">
          <p className="text-sm font-semibold mb-4">{dict.stats.folderAccuracyTitle}</p>
          <div className="space-y-3">
            {folderStats.map((f) => (
              <div key={f.name} className="flex items-center gap-3">
                <span className="text-sm w-40 truncate">{f.name}</span>
                <div className="flex-1 h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      (f.accuracy ?? 0) >= 70
                        ? "bg-green-500"
                        : (f.accuracy ?? 0) >= 40
                          ? "bg-amber-500"
                          : "bg-red-500"
                    }`}
                    style={{ width: `${f.accuracy ?? 0}%` }}
                  />
                </div>
                <span className="text-xs text-muted-foreground w-20 text-right">
                  {f.accuracy}% · {f.total} {dict.stats.revShort}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
