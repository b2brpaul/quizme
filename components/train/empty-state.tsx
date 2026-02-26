import Link from "next/link"
import { Button } from "@/components/ui/button"
import { PartyPopper, Plus } from "lucide-react"

interface EmptyStateProps {
  hasCards: boolean
}

export function EmptyState({ hasCards }: EmptyStateProps) {
  if (!hasCards) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center max-w-md mx-auto">
        <div className="w-20 h-20 bg-indigo-100 rounded-full flex items-center justify-center mb-6">
          <Plus className="h-10 w-10 text-indigo-500" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 mb-3">
          No cards yet
        </h2>
        <p className="text-muted-foreground mb-8">
          You haven&apos;t created any flashcards yet. Head to the Knowledge tab to
          create your first card.
        </p>
        <Button asChild size="lg" className="gap-2">
          <Link href="/dashboard/knowledge">
            <Plus className="h-5 w-5" />
            Create your first card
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
        All caught up! 🎉
      </h2>
      <p className="text-muted-foreground mb-8">
        You&apos;ve reviewed all your cards for today. Great work! Come back tomorrow
        for your next session, or add more cards to study.
      </p>
      <div className="flex gap-3">
        <Button asChild variant="outline" className="gap-2">
          <Link href="/dashboard/knowledge">
            <Plus className="h-4 w-4" />
            Add more cards
          </Link>
        </Button>
      </div>
    </div>
  )
}
