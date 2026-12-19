import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { getI18n } from "@/lib/i18n/server"

interface AdminUser {
  id: string
  email: string | null
  first_name: string | null
  created_at: string
  signup_channel: string | null
  plan: string
  cards: number
  reviews: number
  ai_evals: number
  ai_generations: number
  last_activity: string | null
}

interface AdminFeedback {
  id: string
  email: string | null
  first_name: string | null
  rating: number | null
  text: string | null
  created_at: string
}

function fmtDate(value: string | null, locale: string): string {
  if (!value) return "—"
  return new Date(value).toLocaleDateString(locale === "en" ? "en-GB" : "fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

export default async function AdminPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { locale, dict } = await getI18n()
  const A = dict.admin

  const { data, error } = await supabase.rpc("admin_get_overview")
  // Not an admin (or migration 005 not applied yet) → behave like a 404
  if (error || !data) redirect("/dashboard")

  // Beta feedback (migration 006): hide the section if not applied yet
  const { data: fbData, error: feedbackError } = await supabase.rpc(
    "admin_get_feedback"
  )
  const feedback = (
    !feedbackError && Array.isArray(fbData) ? fbData : []
  ) as AdminFeedback[]

  const users = (Array.isArray(data) ? data : []) as AdminUser[]

  // AI cost this month per user (migration 014): empty if not applied yet
  const { data: spendData } = await supabase.rpc("admin_ai_spend")
  const spend = new Map<string, number>(
    (Array.isArray(spendData) ? (spendData as { user_id: string; cost_micro: number }[]) : []).map((r) => [
      r.user_id,
      Number(r.cost_micro) || 0,
    ]),
  )
  const totalSpend = Array.from(spend.values()).reduce((a, b) => a + b, 0)
  const fmtCost = (micro: number) => `${(micro / 1e6).toFixed(micro >= 1e6 ? 2 : 3)} $`

  // Channel summary
  const channels = new Map<
    string,
    { signups: number; activated: number; cards: number; reviews: number }
  >()
  for (const u of users) {
    const key = u.signup_channel ?? A.channels.direct
    const entry = channels.get(key) ?? {
      signups: 0,
      activated: 0,
      cards: 0,
      reviews: 0,
    }
    entry.signups++
    if (u.reviews > 0) entry.activated++
    entry.cards += u.cards
    entry.reviews += u.reviews
    channels.set(key, entry)
  }
  const channelRows = Array.from(channels.entries()).sort(
    (a, b) => b[1].signups - a[1].signups
  )

  const totalUsers = users.length
  const activated = users.filter((u) => u.reviews > 0).length
  const totalCards = users.reduce((sum, u) => sum + u.cards, 0)
  const totalReviews = users.reduce((sum, u) => sum + u.reviews, 0)

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{A.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {A.subtitle}
        </p>
      </div>

      {/* Headline numbers */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: A.kpis.users, value: totalUsers },
          { label: A.kpis.activated, value: activated },
          { label: A.kpis.cards, value: totalCards },
          { label: A.kpis.reviews, value: totalReviews },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-border bg-card p-4"
          >
            <div className="text-2xl font-bold">{item.value}</div>
            <div className="text-xs text-muted-foreground mt-1">{item.label}</div>
          </div>
        ))}
      </div>

      {/* Channels */}
      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-lg font-semibold mb-3">{A.channelsTitle}</h2>
        {channelRows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{A.noSignups}</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted-foreground border-b border-border">
                <th className="py-2 font-medium">{A.channels.channel}</th>
                <th className="py-2 font-medium">{A.channels.signups}</th>
                <th className="py-2 font-medium">{A.channels.activated}</th>
                <th className="py-2 font-medium">{A.channels.cards}</th>
                <th className="py-2 font-medium">{A.channels.reviews}</th>
              </tr>
            </thead>
            <tbody>
              {channelRows.map(([name, stats]) => (
                <tr key={name} className="border-b border-border last:border-0">
                  <td className="py-2 font-medium">{name}</td>
                  <td className="py-2">{stats.signups}</td>
                  <td className="py-2">
                    {stats.activated} ({Math.round((100 * stats.activated) / stats.signups)}%)
                  </td>
                  <td className="py-2">{stats.cards}</td>
                  <td className="py-2">{stats.reviews}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Users */}
      <div className="rounded-xl border border-border bg-card p-5 overflow-x-auto">
        <h2 className="text-lg font-semibold mb-3">{A.usersTitle}</h2>
        <table className="w-full text-sm min-w-[800px]">
          <thead>
            <tr className="text-left text-muted-foreground border-b border-border">
              <th className="py-2 font-medium">{A.users.email}</th>
              <th className="py-2 font-medium">{A.users.channel}</th>
              <th className="py-2 font-medium">{A.users.signedUp}</th>
              <th className="py-2 font-medium">{A.users.cards}</th>
              <th className="py-2 font-medium">{A.users.reviews}</th>
              <th className="py-2 font-medium">{A.users.ai}</th>
              <th className="py-2 font-medium">
                {A.users.aiCost} ({fmtCost(totalSpend)})
              </th>
              <th className="py-2 font-medium">{A.users.lastActivity}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-border last:border-0">
                <td className="py-2">{u.email ?? "—"}</td>
                <td className="py-2">{u.signup_channel ?? A.users.direct}</td>
                <td className="py-2">{fmtDate(u.created_at, locale)}</td>
                <td className="py-2">{u.cards}</td>
                <td className="py-2">{u.reviews}</td>
                <td className="py-2">
                  {u.ai_evals}/{u.ai_generations}
                </td>
                <td className="py-2">{spend.has(u.id) ? fmtCost(spend.get(u.id) ?? 0) : "—"}</td>
                <td className="py-2">{fmtDate(u.last_activity, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Beta feedback */}
      {!feedbackError && (
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="text-lg font-semibold mb-3">{A.feedback.title}</h2>
          {feedback.length === 0 ? (
            <p className="text-sm text-muted-foreground">{A.feedback.empty}</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b border-border">
                  <th className="py-2 font-medium">{A.feedback.date}</th>
                  <th className="py-2 font-medium">{A.feedback.user}</th>
                  <th className="py-2 font-medium">{A.feedback.rating}</th>
                  <th className="py-2 font-medium">{A.feedback.text}</th>
                </tr>
              </thead>
              <tbody>
                {feedback.map((f) => (
                  <tr
                    key={f.id}
                    className="border-b border-border last:border-0 align-top"
                  >
                    <td className="py-2 whitespace-nowrap">
                      {fmtDate(f.created_at, locale)}
                    </td>
                    <td className="py-2 whitespace-nowrap">
                      {f.email ?? f.first_name ?? "—"}
                    </td>
                    <td className="py-2 whitespace-nowrap text-amber-500">
                      {f.rating ? (
                        <>
                          {"★".repeat(f.rating)}
                          <span className="text-muted-foreground">
                            {"☆".repeat(5 - f.rating)}
                          </span>
                        </>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="py-2">{f.text ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}
