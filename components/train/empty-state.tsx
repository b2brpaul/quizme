"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { PartyPopper, Plus } from "lucide-react"
import { useI18n } from "@/components/i18n/locale-provider"

interface EmptyStateProps {
  hasCards: boolean
}

export function EmptyState({ hasCards }: EmptyStateProps) {
  const { dict } = useI18n()
  if (!hasCards) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center max-w-md mx-auto">
        <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mb-6">
          <Plus className="h-10 w-10 text-indigo-500" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 mb-3">
          {dict.train.noCardsTitle}
        </h2>
        <p className="text-muted-foreground mb-8">
          {dict.train.noCardsBody}
        </p>
        <Button asChild size="lg" className="gap-2">
          <Link href="/dashboard/knowledge">
            <Plus className="h-5 w-5" />
            {dict.train.createFirstCta}
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center justify-center py-20 text-center max-w-md mx-auto">
      <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6">
        <PartyPopper className="h-10 w-10 text-green-500" />
      </div>
      <h2 className="text-2xl font-bold text-slate-800 mb-3">
        {dict.train.caughtUpTitle}
      </h2>
      <p className="text-muted-foreground mb-8">
        {dict.train.caughtUpBody}
      </p>
      <div className="flex gap-3">
        <Button asChild variant="outline" className="gap-2">
          <Link href="/dashboard/knowledge">
            <Plus className="h-4 w-4" />
            {dict.train.addMoreCta}
          </Link>
        </Button>
      </div>
    </div>
  )
}
