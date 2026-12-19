import Link from "next/link"
import { Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { getI18n } from "@/lib/i18n/server"
import { Button } from "@/components/ui/button"
import { NewTextForm } from "@/components/par-coeur/new-text-form"
import { LibraryTabs } from "@/components/layout/library-tabs"
import { Countdown, MasteryBar } from "@/components/par-coeur/countdown"
import { daysUntil, planDose, planSize, textMastery, KEEP_SIZE } from "@/lib/par-coeur"
import { getTimeZone } from "@/lib/day-server"
import type { LearnText } from "@/types"

export default async function ParCoeurPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; text?: string; title?: string }>
}) {
  const { new: showNew, text: sharedText, title: sharedTitle } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const { dict } = await getI18n()
  const t = dict.parCoeur
  const tz = await getTimeZone()

  const [textsRes, passagesRes] = await Promise.all([
    supabase.from("texts").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase
      .from("text_passages")
      .select("text_id, position, leitner_box, next_review_at, last_reviewed_at, review_count")
      .eq("user_id", user.id),
  ])
  const texts = (textsRes.data ?? []) as LearnText[]
  const passages = passagesRes.data ?? []
  const now = new Date()
  const isPast = (x: LearnText) => (daysUntil(x.target_date, now, tz) ?? 0) < 0
  const current = texts.filter((x) => !isPast(x))
  const finished = texts.filter(isPast)

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <LibraryTabs />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.title}</h1>
          <p className="mt-1 text-muted-foreground">{t.subtitle}</p>
        </div>
        {texts.length > 0 && !showNew && (
          <Button asChild className="gap-2">
            <Link href="/dashboard/par-coeur?new=1">
              <Plus className="h-4 w-4" />
              {t.newText}
            </Link>
          </Button>
        )}
      </div>

      {(texts.length === 0 || showNew) && (
        <div className="space-y-3">
          {texts.length === 0 && (
            <div>
              <h2 className="text-lg font-semibold">{t.emptyTitle}</h2>
              <p className="text-sm text-muted-foreground">{t.emptyBody}</p>
            </div>
          )}
          <NewTextForm initialText={sharedText} initialTitle={sharedTitle} />
          {showNew && texts.length > 0 && (
            <div className="text-right">
              <Link href="/dashboard/par-coeur" className="text-sm text-muted-foreground hover:underline">
                {t.back}
              </Link>
            </div>
          )}
        </div>
      )}

      {[
        { label: t.inProgress, group: current },
        { label: t.finished, group: finished },
      ]
        .filter(({ group }) => group.length > 0)
        .map(({ label, group }) => (
          <section key={label} className="space-y-3">
            {finished.length > 0 && (
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{label}</h2>
            )}
            <div className="grid gap-3">
        {group.map((text) => {
          const ps = passages.filter((p) => p.text_id === text.id)
          const mastery = textMastery(ps, now)
          const plan = planDose(ps, text.target_date, now, tz)
          const todo = Math.min(planSize(plan), KEEP_SIZE)
          return (
            <Link
              key={text.id}
              href={`/dashboard/par-coeur/${text.id}`}
              className="block rounded-2xl border border-border bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{t.kinds[text.kind]}</p>
                  <h3 className="truncate text-lg font-semibold">{text.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {ps.length === 1 ? t.passagesCountOne : t.passagesCount.replace("{n}", String(ps.length))}
                    {todo > 0 && <> · <span className="font-medium text-indigo-700">{todo === 1 ? t.startDoseOne : t.startDose.replace("{n}", String(todo))}</span></>}
                  </p>
                </div>
                <Countdown daysLeft={daysUntil(text.target_date, now, tz)} labels={t} />
              </div>
              <div className="mt-4 flex items-center gap-3">
                <MasteryBar value={mastery} />
                <span className="shrink-0 text-sm font-semibold tabular-nums">{t.masteryShort.replace("{n}", String(mastery))}</span>
              </div>
            </Link>
          )
        })}
            </div>
          </section>
        ))}
    </div>
  )
}
