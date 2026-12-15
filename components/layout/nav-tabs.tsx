"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { useI18n } from "@/components/i18n/locale-provider"
import { Home, Drama, GraduationCap, TrendingUp, type LucideIcon } from "lucide-react"

/**
 * Primary navigation: 4 destinations only (UX audit 2026-12-15).
 * Secondary pages (train, generate, import/export, archive) live inside
 * "Examens" and keep that tab active.
 */
interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  match: (pathname: string) => boolean
}

const EXAMS_PATHS = [
  "/dashboard/knowledge",
  "/dashboard/train",
  "/dashboard/generate",
  "/dashboard/import",
  "/dashboard/archive",
]

function useNavItems(): NavItem[] {
  const { dict } = useI18n()
  return [
    {
      label: dict.nav.home,
      href: "/dashboard",
      icon: Home,
      match: (p) => p === "/dashboard",
    },
    {
      label: dict.nav.parCoeur,
      href: "/dashboard/par-coeur",
      icon: Drama,
      match: (p) => p.startsWith("/dashboard/par-coeur"),
    },
    {
      label: dict.nav.exams,
      href: "/dashboard/knowledge",
      icon: GraduationCap,
      match: (p) => EXAMS_PATHS.some((x) => p.startsWith(x)),
    },
    {
      label: dict.nav.progress,
      href: "/dashboard/stats",
      icon: TrendingUp,
      match: (p) => p.startsWith("/dashboard/stats"),
    },
  ]
}

/** Desktop: inline tabs in the top bar. */
export function NavTabs({ className = "" }: { className?: string }) {
  const items = useNavItems()
  const pathname = usePathname()

  return (
    <nav className={cn("flex items-center gap-1", className)}>
      {items.map((item) => {
        const isActive = item.match(pathname)
        const Icon = item.icon
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap",
              isActive
                ? "bg-indigo-50 text-indigo-700"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            )}
          >
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

/**
 * Mobile: floating tab bar. It sits above the iPhone home indicator
 * (safe-area inset) instead of under it, with a solid pill on the active tab.
 */
export function BottomNav() {
  const items = useNavItems()
  const pathname = usePathname()

  return (
    <nav
      className="md:hidden fixed inset-x-3 z-40 bottom-[max(0.75rem,env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-[0_8px_30px_rgba(15,23,42,0.12)] backdrop-blur-md">
        {items.map((item) => {
          const isActive = item.match(pathname)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-semibold leading-tight transition-colors active:scale-95",
                isActive
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30"
                  : "text-slate-500 hover:text-slate-900"
              )}
            >
              <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 2} />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
