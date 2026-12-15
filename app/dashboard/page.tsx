import Link from "next/link"
import { ArrowRight, CheckCircle2, Drama, Flame, GraduationCap, Plus, TrendingUp } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { getI18n } from "@/lib/i18n/server"
import { Countdown } from "@/components/par-coeur/countdown"
import { WelcomeTour } from "@/components/onboarding/welcome-tour"
import { daysUntil, planDose } from "@/lib/par-coeur"
import { memorySnapshot, streakDays } from "@/lib/memory"
import type { LearnText } from "@/types"

/**
 * Home ("Aujourd'hui"), UX audit 2026-12-15: one screen that says what to do
 * today across both modes, then how memory is going, then how to add more.
 * The card library moved to Examens (/dashboard/knowledge).
 */
export default async function HomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { dict } = await getI18n()
  const h = dict.home
  const now = new Date()

  const [profileRes, textsRes, passagesRes, cardsRes, historyRes] = await Promise.all([
    supabase.from("profiles").select("first_name").eq("id", user.id).single(),
    supabase.from("texts").select("*").eq("user_id", user.id).order("target_date", { ascending: true, nullsFirst: false }),
    supabase
      .from("text_passages")
      .select("text_id, position, leitner_box, next_review_at, last_reviewed_at")
      .eq("user_id", user.id),
    supabase
      .from("cards")
      .select("id, leitner_box, next_review_at, last_reviewed_at, archived_at")
      .eq("user_id", user.id),
    supabase
      .from("review_history")
      .select("reviewed_at")
      .eq("user_id", user.id)
      .order("reviewed_at", { ascending: false })
      .limit(1000),
  ])

  const firstName = profileRes.data?.first_name as string | null | undefined
  const texts = (textsRes.data ?? []) as LearnText[]
  const passages = passagesRes.data ?? []
  const cards = (cardsRes.data ?? []).filter((c) => !c.archived_at)
  const dueCards = cards.filter((c) => c.next_review_at && new Date(c.next_review_at) <= now).length
  const streak = streakDays((historyRes.data ?? []).map((r) => r.reviewed_at as string), now)
  const memory = cards.length > 0 ? memorySnapshot(cards, now) : null

  const textTasks = texts
    .map((text) => {
      const plan = planDose(passages.filter((p) => p.text_id === text.id), text.target_date, now)
      return { text, todo: plan.review.length + plan.fresh.length }
    })
    .filter((t) => t.todo > 0)

  const isNew = texts.length === 0 && cards.length === 0
  const hasTasks = textTasks.length > 0 || dueCards > 0

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <WelcomeTour />

      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          {firstName ? h.hello.replace("{name}", firstName) : h.helloAnon}
        </h1>
        <p className="mt-1 text-muted-foreground">{isNew ? h.welcomeBody : h.todaySub}</p>
      </div>

      {isNew ? (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">{h.welcomeTitle}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <ChoiceTile
              href="/dashboard/par-coeur?new=1"
              icon={<Drama className="h-6 w-6" />}
              title={h.welcomeText}
              body={h.welcomeTextSub}
              primary
            />
            <ChoiceTile
              href="/dashboard/knowledge"
              icon={<GraduationCap className="h-6 w-6" />}
              title={h.welcomeCards}
              body={h.welcomeCardsSub}
            />
          </div>
        </section>
      ) : (
        <>
          {/* Today's session */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{h.todayTitle}</h2>
            {hasTasks ? (
              <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
                {textTasks.map(({ text, todo }) => (
                  <TaskRow
                    key={text.id}
                    href={`/dashboard/par-coeur/${text.id}/dose`}
                    icon={<Drama className="h-5 w-5" />}
                    kicker={dict.parCoeur.kinds[text.kind]}
                    title={text.title}
                    detail={todo === 1 ? h.textTodoOne : h.textTodo.replace("{n}", String(todo))}
                    badge={<Countdown daysLeft={daysUntil(text.target_date, now)} labels={dict.parCoeur} className="text-xs px-2.5" />}
                    cta={h.start}
                  />
                ))}
                {dueCards > 0 && (
                  <TaskRow
                    href="/dashboard/train"
                    icon={<GraduationCap className="h-5 w-5" />}
                    kicker={h.examsLabel}
                    title={dueCards === 1 ? h.cardsDueOne : h.cardsDue.replace("{n}", String(dueCards))}
                    cta={h.start}
                  />
                )}
              </div>
            ) : (
              <div className="flex items-start gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold text-emerald-900">{h.allDoneTitle}</p>
                  <p className="text-sm text-emerald-800">{h.allDoneBody}</p>
                </div>
              </div>
            )}
          </section>

          {/* Memory at a glance */}
          {(memory || streak > 0) && (
            <Link
              href="/dashboard/stats"
              className="flex items-center justify-between gap-4 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-white p-5 transition hover:border-indigo-300"
            >
              <div className="min-w-0 space-y-1">
                {memory && (
                  <p className="text-xl font-bold text-indigo-700">
                    🧠 {h.memoryTitle.replace("{n}", String(memory.score))}
                  </p>
                )}
                {streak > 0 && (
                  <p className="flex items-center gap-1.5 text-sm font-medium text-amber-700">
                    <Flame className="h-4 w-4" />
                    {streak === 1 ? h.streakOne : h.streak.replace("{n}", String(streak))}
                  </p>
                )}
              </div>
              <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-indigo-700">
                <TrendingUp className="h-4 w-4" />
                <span className="hidden sm:inline">{h.seeProgress}</span>
                <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          )}

          {/* Add something */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{h.addTitle}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <ChoiceTile
                href="/dashboard/par-coeur?new=1"
                icon={<Plus className="h-5 w-5" />}
                title={h.addText}
                body={h.addTextSub}
                compact
              />
              <ChoiceTile
                href="/dashboard/knowledge"
                icon={<Plus className="h-5 w-5" />}
                title={h.addCards}
                body={h.addCardsSub}
                compact
              />
            </div>
          </section>
        </>
      )}
    </div>
  )
}

function TaskRow({
  href,
  icon,
  kicker,
  title,
  detail,
  badge,
  cta,
}: {
  href: string
  icon: React.ReactNode
  kicker: string
  title: string
  detail?: string
  badge?: React.ReactNode
  cta: string
}) {
  return (
    <Link href={href} className="flex items-center gap-4 p-4 transition hover:bg-indigo-50/50">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{kicker}</p>
        <p className="truncate font-semibold">{title}</p>
        {(detail || badge) && (
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {badge}
            {detail && <span>{detail}</span>}
          </div>
        )}
      </div>
      <span className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white">
        {cta}
        <ArrowRight className="h-4 w-4" />
      </span>
      <ArrowRight className="sm:hidden h-5 w-5 shrink-0 text-indigo-600" />
    </Link>
  )
}

function ChoiceTile({
  href,
  icon,
  title,
  body,
  primary = false,
  compact = false,
}: {
  href: string
  icon: React.ReactNode
  title: string
  body: string
  primary?: boolean
  compact?: boolean
}) {
  return (
    <Link
      href={href}
      className={
        primary
          ? "group flex flex-col gap-3 rounded-2xl border border-indigo-600 bg-indigo-600 p-5 text-white shadow-sm transition hover:bg-indigo-700"
          : `group flex ${compact ? "items-center gap-4 p-4" : "flex-col gap-3 p-5"} rounded-2xl border border-border bg-white shadow-sm transition hover:border-indigo-300`
      }
    >
      <div
        className={`flex shrink-0 items-center justify-center rounded-full ${compact ? "h-10 w-10" : "h-12 w-12"} ${
          primary ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
        }`}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <p className={`text-sm ${primary ? "text-white/80" : "text-muted-foreground"}`}>{body}</p>
      </div>
    </Link>
  )
}
