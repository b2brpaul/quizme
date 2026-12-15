import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { NavTabs } from "./nav-tabs"
import { UserMenu } from "./user-menu"
import { KeeplaMark } from "@/components/brand/logo"
import { Profile } from "@/types"

/**
 * Top bar, deliberately minimal (UX audit 2026-12-15): logo, 4 tabs on
 * desktop, and one account menu that holds the rest (feedback, language,
 * notifications, admin, sign out). Counters moved to the home page.
 */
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

  return (
    <header className="sticky top-0 z-40 w-full pt-[env(safe-area-inset-top)] border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-14 sm:h-16 items-center justify-between gap-4">
          <Link href="/dashboard" className="flex items-center gap-2 shrink-0">
            <KeeplaMark className="w-8 h-8" />
            <span className="font-bold text-lg tracking-tight">Keepla</span>
          </Link>

          <NavTabs className="hidden md:flex" />

          <UserMenu
            profile={profile as Profile | null}
            isAdmin={Boolean(profile?.is_admin)}
          />
        </div>
      </div>
    </header>
  )
}
