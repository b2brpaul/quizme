"use client"

import Link from "next/link"
import { MessageSquare } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"

/**
 * Beta feedback loop: the "Ton avis" pill in the top bar now routes to a
 * dedicated page (/dashboard/feedback) instead of opening a modal.
 * Paul's request (2026-12-02): the modal was unreliable/too high on iPhone,
 * and a page lets us explain what feedback we expect.
 */
export function FeedbackWidget() {
  const { dict } = useI18n()

  return (
    <Link
      href="/dashboard/feedback"
      aria-label={dict.feedback.button}
      className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-2.5 sm:py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-200"
    >
      <MessageSquare className="h-4 w-4 text-slate-500" />
      <span className="hidden sm:inline">{dict.feedback.button}</span>
    </Link>
  )
}
