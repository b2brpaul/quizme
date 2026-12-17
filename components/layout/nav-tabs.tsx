"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { useI18n } from "@/components/i18n/locale-provider"
import { Home, Library, Plus, TrendingUp, type LucideIcon } from "lucide-react"
import { CARD_PATHS, TEXT_PATHS } from "@/components/layout/library-tabs"

/**
 * Primary navigation: 3 destinations (audit UX 2026-12-16, lot 4) and one
 * "Ajouter" button. Texts and cards both live in the Bibliothèque.
 */
interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  match: (pathname: string) => boolean
}

function useNavItems(): NavItem[] {
  const { dict } = useI18n()
  return [
    {
      label: dict.nav.today,
      href: "/dashboard",
      icon: Home,
      match: (p) => p === "/dashboard",
    },
    {
      label: dict.nav.library,
      href: "/dashboard/par-coeur",
      icon: Library,
      match: (p) => [...TEXT_PATHS, ...CARD_PATHS].some((x) => p.startsWith(x)),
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
      <AddButton className="ml-2" />
    </nav>
  )
}

/** The single way in to add something to learn. */
function AddButton({ className = "" }: { className?: string }) {
  const { dict } = useI18n()
  const pathname = usePathname()
  return (
    <Link
      href="/dashboard/add"
      aria-current={pathname === "/dashboard/add" ? "page" : undefined}
      className={cn(
        "flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700",
        className,
      )}
    >
      <Plus className="h-4 w-4" />
      {dict.nav.add}
    </Link>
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
      <div className="flex items-stretch gap-2">
      <div className="grid flex-1 grid-cols-3 gap-1 rounded-2xl border border-slate-200/80 bg-white/95 p-1.5 shadow-[0_8px_30px_rgba(15,23,42,0.12)] backdrop-blur-md">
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
      <MobileAdd />
      </div>
    </nav>
  )
}

function MobileAdd() {
  const { dict } = useI18n()
  return (
    <Link
      href="/dashboard/add"
      aria-label={dict.nav.add}
      className="flex w-16 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border border-indigo-200 bg-white text-[11px] font-semibold text-indigo-700 shadow-[0_8px_30px_rgba(15,23,42,0.12)] active:scale-95"
    >
      <Plus className="h-6 w-6" strokeWidth={2.5} />
      {dict.nav.add}
    </Link>
  )
}
