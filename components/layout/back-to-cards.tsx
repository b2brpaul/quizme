"use client"

import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"
import { cn } from "@/lib/utils"

/** "← Mes cartes": return path for the secondary pages of Examens. */
export function BackToCards({ className }: { className?: string }) {
  const { dict } = useI18n()
  return (
    <Link
      href="/dashboard/knowledge"
      className={cn(
        "inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground",
        className
      )}
    >
      <ArrowLeft className="h-4 w-4" />
      {dict.nav.backToCards}
    </Link>
  )
}
