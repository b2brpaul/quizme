"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { BookOpen, Dumbbell, Wand2, FileUp, BarChart3, Archive, Shield } from "lucide-react"

export function NavTabs({ isAdmin = false }: { isAdmin?: boolean }) {
  const tabs = [
  {
    label: "Knowledge",
    href: "/dashboard/knowledge",
    icon: BookOpen,
  },
  {
    label: "Train",
    href: "/dashboard/train",
    icon: Dumbbell,
  },
  {
    label: "Generate",
    href: "/dashboard/generate",
    icon: Wand2,
  },
  {
    label: "Import",
    href: "/dashboard/import",
    icon: FileUp,
  },
  {
    label: "Stats",
    href: "/dashboard/stats",
    icon: BarChart3,
  },
  {
    label: "Archive",
    href: "/dashboard/archive",
    icon: Archive,
  },
  ...(isAdmin
    ? [
        {
          label: "Admin",
          href: "/dashboard/admin",
          icon: Shield,
        },
      ]
    : []),
]

  const pathname = usePathname()

  return (
    <nav className="flex items-center gap-1">
      {tabs.map((tab) => {
        const isActive = pathname.startsWith(tab.href)
        const Icon = tab.icon
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
              isActive
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            )}
          >
            <Icon className="h-4 w-4" />
            <span className="hidden md:inline">{tab.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
