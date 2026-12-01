import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { NavTabs } from "./nav-tabs"
import { UserMenu } from "./user-menu"
import { LocaleSwitcher } from "@/components/i18n/locale-switcher"
import { FeedbackWidget } from "@/components/feedback/feedback-widget"
import { getI18n } from "@/lib/i18n/server"
import { Brain, BookOpen, Target } from "lucide-react"
import { Profile, Stats } from "@/types"

async function getStats(userId: string): Promise<Stats> {
  const supabase = await createClient()

  const { count: total_cards } = await supabase
    .from("cards")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)

  const { count: due_today } = await supabase
    .from("cards")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId)
    .lte("next_review_at", new Date().toISOString())

  return {
    total_cards: total_cards ?? 0,
    due_today: due_today ?? 0,
  }
}

export async function TopBar() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single()

  const stats = await getStats(user.id)
  const { dict } = await getI18n()

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 sm:h-16 items-center justify-between gap-2 sm:gap-4">
          {/* Logo */}
          <Link
            href="/dashboard/knowledge"
            className="flex items-center gap-2 shrink-0"
          >
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight hidden sm:block">
              QuizMe
            </span>
          </Link>

          {/* Navigation */}
          <NavTabs isAdmin={Boolean(profile?.is_admin)} className="hidden md:flex" />

          {/* Right side: stats + locale + user */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-slate-100 rounded-full px-3 py-1.5 text-sm font-medium text-slate-700">
                <BookOpen className="h-3.5 w-3.5 text-slate-500" />
                <span>
                  {stats.total_cards}{" "}
                  {stats.total_cards === 1
                    ? dict.topbar.cardSingular
                    : dict.topbar.cardPlural}
                </span>
              </div>
              <div
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ${
                  stats.due_today > 0
                    ? "bg-indigo-100 text-indigo-700"
                    : "bg-green-100 text-green-700"
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                <span>
                  {stats.due_today > 0
                    ? `${stats.due_today} ${dict.topbar.toReview}`
                    : dict.topbar.allCaughtUp}
                </span>
              </div>
            </div>

            <FeedbackWidget />

            <LocaleSwitcher />

            <UserMenu profile={profile as Profile | null} />
          </div>
        </div>

        {/* Mobile: nav as a fixed, horizontally scrollable strip under the top row */}
        <div className="md:hidden -mx-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <NavTabs isAdmin={Boolean(profile?.is_admin)} />
        </div>
      </div>
    </header>
  )
}
