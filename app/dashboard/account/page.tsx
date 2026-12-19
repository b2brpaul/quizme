import { redirect } from "next/navigation"
import { Sparkles } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { getI18n } from "@/lib/i18n/server"
import { AI_KINDS, getAiBudget } from "@/lib/ai-budget"

export async function generateMetadata() {
  const { dict } = await getI18n()
  return { title: dict.account.metaTitle }
}

/**
 * Mon compte: plan and the monthly AI gauges (Paul 19/12: limits sized to
 * keep a 60 % margin, shown to users as gauges, like Allpeak).
 */
export default async function AccountPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { dict, locale } = await getI18n()
  const A = dict.account
  const budget = await getAiBudget(supabase, user.id)
  const pct = budget.budgetMicro > 0 ? Math.min(100, Math.round((budget.spentMicro / budget.budgetMicro) * 100)) : 100
  const empty = budget.spentMicro >= budget.budgetMicro
  // Always the 1st of next month.
  const nextMonth = new Date(`${budget.resetsOn}T00:00:00Z`).toLocaleDateString(locale === "en" ? "en-GB" : "fr-FR", {
    month: "long",
    timeZone: "UTC",
  })
  const resets = locale === "en" ? `1 ${nextMonth}` : `1er ${nextMonth}`
  const barColor = pct >= 90 ? "bg-rose-500" : pct >= 70 ? "bg-amber-500" : "bg-indigo-600"

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{A.title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {user.email} · {budget.plan === "pro" ? A.planPro : A.planFree}
      </p>

      <section className="mt-6 rounded-2xl border border-border bg-card p-4 sm:p-6" aria-labelledby="ai-title">
        <h2 id="ai-title" className="flex items-center gap-2 text-lg font-semibold">
          <Sparkles className="h-5 w-5 text-indigo-600" aria-hidden />
          {A.aiTitle}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{A.aiIntro}</p>

        {budget.available ? (
          <>
            <div className="mt-4 flex items-baseline justify-between text-sm">
              <span className="font-medium">{A.used.replace("{p}", String(pct))}</span>
              <span className="text-muted-foreground">{A.resets.replace("{date}", resets)}</span>
            </div>
            <div
              className="mt-2 h-3 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-label={A.aiTitle}
            >
              <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.max(pct, 2)}%` }} />
            </div>

            {empty ? (
              <p className="mt-4 text-sm">{A.empty}</p>
            ) : (
              <>
                <p className="mt-4 text-sm font-medium">{A.left}</p>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {AI_KINDS.map((k) => (
                    <li key={k} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" aria-hidden />
                      {A.kinds[k].replace("{n}", budget.byKind[k].remaining.toLocaleString(locale === "en" ? "en-GB" : "fr-FR"))}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">{A.leftNote}</p>
              </>
            )}
          </>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">{A.unavailable}</p>
        )}

        <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">{A.alwaysFree}</p>
      </section>
    </div>
  )
}
