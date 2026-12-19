import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Drama, Play, Settings } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { getI18n } from "@/lib/i18n/server"
import { Button } from "@/components/ui/button"
import { forecastLabel, tomorrowLabel } from "@/lib/par-coeur-labels"
import { KeepAfterJ } from "@/components/par-coeur/keep-after-j"
import { LastRehearsal } from "@/components/par-coeur/last-rehearsal"
import { Countdown, MasteryBar } from "@/components/par-coeur/countdown"
import { daysUntil, planDose, planSize, readyForecast, textMastery, tomorrowSize, KEEP_SIZE } from "@/lib/par-coeur"
import { getTimeZone } from "@/lib/day-server"
import { stageOf, type Stage } from "@/lib/memory"
import type { LearnText, TextPassage } from "@/types"

const STAGE_DOT: Record<Stage, string> = {
  new: "bg-slate-300",
  fragile: "bg-rose-400",
  growing: "bg-amber-400",
  solid: "bg-emerald-500",
  engraved: "bg-indigo-600",
}

export default async function TextPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { dict } = await getI18n()
  const t = dict.parCoeur
  const tz = await getTimeZone()

  const [textRes, passagesRes] = await Promise.all([
    supabase.from("texts").select("*").eq("id", id).maybeSingle(),
    supabase.from("text_passages").select("*").eq("text_id", id).order("position", { ascending: true }),
  ])
  const text = textRes.data as LearnText | null
  if (!text) notFound()
  const passages = (passagesRes.data ?? []) as TextPassage[]

  const now = new Date()
  const daysLeft = daysUntil(text.target_date, now, tz)
  const mastery = textMastery(passages, now)
  const plan = planDose(passages, text.target_date, now, tz)
  const todo = Math.min(planSize(plan), KEEP_SIZE)
  const unseen = passages.filter((p) => p.leitner_box === 0).length

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/dashboard/par-coeur" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          {t.back}
        </Link>
        <Link
          href={`/dashboard/par-coeur/${text.id}/reglages`}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Settings className="h-4 w-4" />
          {t.settings}
        </Link>
      </div>

      {daysLeft === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <div>
            <p className="font-semibold text-rose-900">{t.dayJTitle}</p>
            <p className="text-sm text-rose-800">{t.dayJBody}</p>
          </div>
          <Button asChild className="gap-2 bg-rose-600 hover:bg-rose-700">
            <Link href={`/dashboard/par-coeur/${text.id}/repetition`}>
              <Drama className="h-4 w-4" />
              {t.dayJCta}
            </Link>
          </Button>
        </div>
      )}
      {daysLeft !== null && daysLeft < 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="font-semibold text-emerald-900">{t.pastTitle}</p>
          <p className="text-sm text-emerald-800">{t.pastBody}</p>
          <KeepAfterJ textId={text.id} />
        </div>
      )}

      <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-6 text-white shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-200">
              {t.kinds[text.kind]}
              {text.character ? ` · ${text.character}` : ""}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{text.title}</h1>
          </div>
          <Countdown daysLeft={daysLeft} labels={t} className="bg-white/95 text-indigo-700" />
        </div>
        <p className="mt-6 text-3xl sm:text-4xl font-extrabold">{t.mastery.replace("{n}", String(mastery))}</p>
        <MasteryBar value={mastery} className="mt-3 bg-white/20" />
        {(daysLeft === null || daysLeft > 0) && (
          <p className="mt-3 text-sm text-indigo-100">
            {todo === 0 ? `${tomorrowLabel(t, tomorrowSize(passages, text.target_date, now, tz))} · ` : ""}
            {forecastLabel(t, readyForecast(passages, text.target_date, now, tz))}
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          {todo > 0 ? (
            <Button asChild size="lg" variant="secondary" className="gap-2 font-semibold">
              <Link href={`/dashboard/par-coeur/${text.id}/keep`}>
                <Play className="h-4 w-4" />
                {todo === 1 ? t.startDoseOne : t.startDose.replace("{n}", String(todo))}
              </Link>
            </Button>
          ) : (
            <>
              <p className="self-center font-medium">{t.doseDoneToday}</p>
              {unseen > 0 && (
                <Button asChild size="sm" variant="secondary">
                  <Link href={`/dashboard/par-coeur/${text.id}/keep?ahead=1`}>{t.learnAhead}</Link>
                </Button>
              )}
            </>
          )}
          <Button asChild size={todo > 0 ? "lg" : "sm"} variant="ghost" className="gap-2 text-white hover:bg-white/15 hover:text-white">
            <Link href={`/dashboard/par-coeur/${text.id}/repetition`}>
              <Drama className="h-4 w-4" />
              {t.rehearsal}
            </Link>
          </Button>
          <LastRehearsal textId={text.id} />
        </div>
      </div>

      {/* Folded by default: a long play has hundreds of passages. */}
      <details className="group space-y-3">
        <summary className="cursor-pointer list-none text-lg font-semibold marker:hidden">
          <span className="inline-flex items-center gap-2">
            <span className="text-indigo-600 transition group-open:rotate-90">›</span>
            {passages.length === 1
              ? t.showPassagesOne
              : t.showPassages.replace("{n}", String(passages.length))}
          </span>
        </summary>
        <ol className="mt-3 space-y-2">
          {passages.map((p) => (
            <li key={p.id} className="flex gap-3 rounded-xl border border-border bg-white p-3">
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${STAGE_DOT[stageOf(p.leitner_box)]}`} title={dict.memory.stages[stageOf(p.leitner_box)]} />
              <div className="min-w-0">
                {p.cue && (
                  <p className="mb-1 line-clamp-1 text-xs italic text-amber-700">
                    {p.cue_speaker ? `${p.cue_speaker} : ` : ""}
                    {p.cue}
                  </p>
                )}
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{p.content}</p>
              </div>
            </li>
          ))}
        </ol>
      </details>
    </div>
  )
}
