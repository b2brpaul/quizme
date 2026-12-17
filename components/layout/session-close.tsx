"use client"

import Link from "next/link"
import { X } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"

/** Way out of a full-screen practice screen. */
export function SessionClose({ href = "/dashboard", label }: { href?: string; label?: string }) {
  const { dict } = useI18n()
  return (
    <Link
      href={href}
      aria-label={dict.parCoeur.closeSession}
      className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
    >
      <X className="h-5 w-5" />
      {label && <span className="truncate">{label}</span>}
    </Link>
  )
}
