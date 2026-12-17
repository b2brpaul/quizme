import Link from "next/link"
import { redirect } from "next/navigation"
import { dayKey, isDueToday } from "@/lib/day"
import { getTimeZone } from "@/lib/day-server"
import type { Card, LearnText } from "@/types"
import { createClient } from "@/lib/supabase/server"
import { getI18n } from "@/lib/i18n/server"
import { accuracyTrend, memorySnapshot, stageOf, streakDays } from "@/lib/memory"
import { daysUntil, textMastery } from "@/lib/par-coeur"
import { loadActivity } from "@/lib/activity-server"
import { MemoryScore } from "@/components/memory/memory-score"
import { Countdown, MasteryBar } from "@/components/par-coeur/countdown"

export async function generateMetadata() {
  const { dict } = await getI18n()
  return { title: dict.stats.metaTitle }
}

/**
 * Progrès (audit UX lot 3): texts first (how much of each one you know,
 * and how long until day J), then the memory as a whole, cards and
 * passages together. Leitner details stay at the bottom, for Examens.
 */
export default async function StatsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { dict } = await getI18n()
  const s = dict.stats
  const tz = await getTimeZone()
  const now = new Date()
  const cutoff30 = new Date(now.getTime() - 30 * 86400000)

  const [cardsRes, history, foldersRes, textsRes, passagesRes] = await Promise.all([
    supabase
      .from("cards")
      .select("id, folder_id, leitner_box, next_review_at, last_reviewed_at")
      .eq("user_id", user.id)
      .is("archived_at", null),
    loadActivity(supabase, user.id),
    supabase.from("folders").select("id, name").eq("user_id", user.id),
    supabase.from("texts").select("*").eq("user_id", user.id).order("target_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("text_passages")
      .select("text_id, position, leitner_box, next_review_at, last_reviewed_at")
      .eq("user_id", user.id),
  ])

  const cards = cardsRes.data ?? []
  const folders = foldersRes.data ?? []
  const texts = (textsRes.data ?? []) as LearnText[]
  const passages = passagesRes.data ?? []

  // --- Memory as a whole: cards and passages ---
  const memory = memorySnapshot([...cards, ...passages], now)
  const engraved = [...cards, ...passages].filter((x) => stageOf(x.leitner_box) === "engraved" || stageOf(x.leitner_box) === "solid").length
  const streak = streakDays(history.map((h) => h.reviewed_at), now, tz)

  // --- 30-day accuracy and volume (both modes) ---
  const recent = history.filter((h) => new Date(h.reviewed_at) >= cutoff30)
  const reviews30 = recent.length
  const trend = accuracyTrend(history, now)
  const accuracy30 = reviews30 > 0 ? Math.round((100 * recent.filter((h) => h.ok).length) / reviews30) : null

  // --- Heatmap: last 84 days, local calendar days ---
  const perDay = new Map<string, number>()
  for (const h of history) {
    const k = dayKey(new Date(h.reviewed_at), tz)
    perDay.set(k, (perDay.get(k) ?? 0) + 1)
  }
  const heatDays: { date: string; count: number }[] = []
  for (let i = 83; i >= 0; i--) {
    const k = dayKey(new Date(now.getTime() - i * 86400000), tz)
    heatDays.push({ date: k, count: perDay.get(k) ?? 0 })
  }
  const maxHeat = Math.max(1, ...heatDays.map((d) => d.count))
  const heatColor = (count: number) => {
    if (count === 0) return "bg-slate-100"
    const ratio = count / maxHeat
    if (ratio > 0.66) return "bg-indigo-600"
    if (ratio > 0.33) return "bg-indigo-400"
    return "bg-indigo-200"
  }

  // --- Examens: Leitner boxes and per-folder accuracy ---
  const totalCards = cards.length
  const dueToday = cards.filter((c) => isDueToday(c.next_review_at, now, tz)).length
  const boxDist = [0, 1, 2, 3, 4, 5, 6, 7].map((b) => cards.filter((c) => c.leitner_box === b).length)
  const maxBox = Math.max(1, ...boxDist)
  const cardById = new Map<string, Card>(cards.map((c) => [c.id, c] as [string, Card]))
  const folderStats = folders
    .map((f) => {
      const revs = recent.filter((h) => h.card_id && cardById.get(h.card_id)?.folder_id === f.id)
      return {
        name: f.name,
        total: revs.length,
        accuracy: revs.length > 0 ? Math.round((100 * revs.filter((r) => r.ok).length) / revs.length) : null,
      }
    })
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{s.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{s.subtitle}</p>
      </div>

      {/* Texts: the Par cœur promise, front and centre */}
      {texts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{s.textsTitle}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {texts.map((text) => {
              const mastery = textMastery(passages.filter((p) => p.text_id === text.id), now)
              return (
                <Link
                  key={text.id}
                  href={`/dashboard/par-coeur/${text.id}`}
                  className="rounded-2xl border border-border bg-white p-4 shadow-sm transition hover:border-indigo-300"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{dict.parCoeur.kinds[text.kind]}</p>
                      <p className="truncate font-semibold">{text.title}</p>
                    </div>
                    <Countdown daysLeft={daysUntil(text.target_date, now, tz)} labels={dict.parCoeur} className="text-xs px-2.5" />
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <MasteryBar value={mastery} />
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{dict.parCoeur.masteryShort.replace("{n}", String(mastery))}</span>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {memory.score > 0 ? (
        <MemoryScore snapshot={memory} labels={dict.memory} />
      ) : (
        <p className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-5 text-sm text-indigo-900">{s.scoreEmpty}</p>
      )}

      {/* Top metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Metric value={`🔥 ${streak}`} label={streak === 1 ? s.streakSingular : s.streakPlural} tone="text-orange-600" />
        <Metric value={accuracy30 !== null ? `${accuracy30}%` : "—"} label={s.accuracyLabel} />
        <Metric value={String(reviews30)} label={s.reviewsLabel} />
        <Metric value={String(engraved)} label={s.engravedLabel} tone="text-indigo-600" />
      </div>
      <p className="-mt-4 text-xs text-muted-foreground">{s.streakJoker}</p>
      {trend && (
        <p
          className={`rounded-2xl border p-4 text-sm ${trend.delta > 0 ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-slate-200 bg-slate-50 text-slate-700"}`}
        >
          {(trend.delta > 0 ? s.trendUp : trend.delta < 0 ? s.trendDown : s.trendFlat)
            .replace("{c}", String(trend.current))
            .replace("{p}", String(trend.previous))
            .replace("{d}", String(Math.abs(trend.delta)))}
        </p>
      )}

      {/* Heatmap */}
      <div className="rounded-xl border border-border bg-card p-5">
        <p className="text-sm font-semibold mb-4">{s.heatmapTitle}</p>
        <div className="flex flex-wrap gap-1">
          {heatDays.map((d) => (
            <div key={d.date} title={`${d.date}: ${d.count} ${s.reviewWord}`} className={`w-4 h-4 rounded-sm ${heatColor(d.count)}`} />
          ))}
        </div>
        <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground">
          <span>{s.less}</span>
          <span className="w-4 h-4 rounded-sm bg-slate-100" />
          <span className="w-4 h-4 rounded-sm bg-indigo-200" />
          <span className="w-4 h-4 rounded-sm bg-indigo-400" />
          <span className="w-4 h-4 rounded-sm bg-indigo-600" />
          <span>{s.more}</span>
        </div>
      </div>

      {/* Examens details, only for card users */}
      {totalCards > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{s.examsTitle}</h2>
            {dueToday > 0 && (
              <Link href="/dashboard/train" className="text-sm font-semibold text-indigo-700 hover:underline">
                {s.dueToday.replace("{n}", String(dueToday))} →
              </Link>
            )}
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <p className="text-sm font-semibold mb-4">{s.boxesTitle}</p>
            <div className="flex items-end gap-2 h-32">
              {boxDist.map((count, box) => (
                <div key={box} className="flex flex-col items-center gap-1 flex-1">
                  <span className="text-xs font-medium text-muted-foreground">{count}</span>
                  <div className="w-full rounded-t-md bg-indigo-500/80" style={{ height: `${Math.max(4, (count / maxBox) * 100)}%` }} />
                  <span className="text-[10px] text-muted-foreground">{box === 7 ? "🏆" : `B${box}`}</span>
                </div>
              ))}
            </div>
          </div>
          {folderStats.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-sm font-semibold mb-4">{s.folderAccuracyTitle}</p>
              <div className="space-y-3">
                {folderStats.map((f) => (
                  <div key={f.name} className="flex items-center gap-3">
                    <span className="text-sm w-40 truncate">{f.name}</span>
                    <div className="flex-1 h-3 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${(f.accuracy ?? 0) >= 70 ? "bg-green-500" : (f.accuracy ?? 0) >= 40 ? "bg-amber-500" : "bg-red-500"}`}
                        style={{ width: `${f.accuracy ?? 0}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground w-20 text-right">
                      {f.accuracy}% · {f.total} {s.revShort}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}

function Metric({ value, label, tone = "" }: { value: string; label: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <p className={`text-3xl font-bold ${tone}`}>{value}</p>
      <p className="text-xs text-muted-foreground mt-1 font-medium">{label}</p>
    </div>
  )
}
