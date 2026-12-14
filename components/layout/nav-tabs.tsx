"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { useI18n } from "@/components/i18n/locale-provider"
import { Drama, BookOpen, Dumbbell, Wand2, FileUp, BarChart3, Archive, Shield } from "lucide-react"

export function NavTabs({ isAdmin = false, className = "" }: { isAdmin?: boolean; className?: string }) {
  const { dict } = useI18n()

  const tabs = [
    {
      label: dict.nav.parCoeur,
      href: "/dashboard/par-coeur",
      icon: Drama,
    },
    {
      label: dict.nav.knowledge,
      href: "/dashboard/knowledge",
      icon: BookOpen,
    },
    {
      label: dict.nav.train,
      href: "/dashboard/train",
      icon: Dumbbell,
    },
    {
      label: dict.nav.generate,
      href: "/dashboard/generate",
      icon: Wand2,
    },
    {
      label: dict.nav.import,
      href: "/dashboard/import",
      icon: FileUp,
    },
    {
      label: dict.nav.stats,
      href: "/dashboard/stats",
      icon: BarChart3,
    },
    {
      label: dict.nav.archive,
      href: "/dashboard/archive",
      icon: Archive,
    },
    ...(isAdmin
      ? [
          {
            label: dict.nav.admin,
            href: "/dashboard/admin",
            icon: Shield,
          },
        ]
      : []),
  ]

  const pathname = usePathname()

  return (
    <nav className={cn("flex items-center gap-1.5", className)}>
      {tabs.map((tab) => {
        const isActive = pathname.startsWith(tab.href)
        const Icon = tab.icon
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "flex items-center gap-2 px-3.5 py-3 sm:px-3 sm:py-2 rounded-lg text-sm font-semibold transition-colors shrink-0 whitespace-nowrap",
              isActive
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            )}
          >
            <Icon className="h-5 w-5 sm:h-4 sm:w-4" />
            <span>{tab.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
