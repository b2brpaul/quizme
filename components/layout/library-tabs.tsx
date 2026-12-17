"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Drama, GraduationCap } from "lucide-react"
import { cn } from "@/lib/utils"
import { useI18n } from "@/components/i18n/locale-provider"

export const TEXT_PATHS = ["/dashboard/par-coeur"]
export const CARD_PATHS = ["/dashboard/knowledge", "/dashboard/generate", "/dashboard/import", "/dashboard/archive"]

/** Bibliothèque: one place for both kinds of things to learn. */
export function LibraryTabs() {
  const { dict } = useI18n()
  const pathname = usePathname()
  const onCards = CARD_PATHS.some((p) => pathname.startsWith(p))
  const items = [
    { href: "/dashboard/par-coeur", label: dict.nav.libraryTexts, icon: Drama, active: !onCards },
    { href: "/dashboard/knowledge", label: dict.nav.libraryCards, icon: GraduationCap, active: onCards },
  ]
  return (
    <nav aria-label={dict.nav.library} className="flex gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold sm:max-w-xs">
      {items.map(({ href, label, icon: Icon, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 transition",
            active ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-800",
          )}
        >
          <Icon className="h-4 w-4" />
          {label}
        </Link>
      ))}
    </nav>
  )
}
