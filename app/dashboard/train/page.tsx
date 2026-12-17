import { createClient } from "@/lib/supabase/server"
import { TrainingSession } from "@/components/train/training-session"
import { EmptyState } from "@/components/train/empty-state"
import { Card } from "@/types"
import { DOSE_SIZE, streakDays, type MemoryCard } from "@/lib/memory"
import { dayKey, endOfDay } from "@/lib/day"
import { getTimeZone } from "@/lib/day-server"
import { SessionClose } from "@/components/layout/session-close"

export default async function TrainPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null
  const tz = await getTimeZone()

  // All queries in parallel (one server round-trip)
  const [cardsRes, dueRes, historyRes] = await Promise.all([
    // Every active card, minimal fields: feeds the Score Mémoire on the end screen
    supabase
      .from("cards")
      .select("id, leitner_box, next_review_at, last_reviewed_at, archived_at")
      .eq("user_id", user.id),
    supabase
      .from("cards")
      .select("*")
      .eq("user_id", user.id)
      .lte("next_review_at", endOfDay(new Date(), tz).toISOString())
      .order("next_review_at", { ascending: true }),
    supabase
      .from("review_history")
      .select("reviewed_at")
      .eq("user_id", user.id)
      .order("reviewed_at", { ascending: false })
      .limit(1000),
  ])

  const allCards = (cardsRes.data ?? []).filter((c) => !c.archived_at)
  const dueCards = ((dueRes.data ?? []) as Card[]).filter((c) => !c.archived_at)

  if (allCards.length === 0 || dueCards.length === 0) {
    return (
      <div>
        <SessionClose />
        <EmptyState hasCards={allCards.length > 0} />
      </div>
    )
  }

  // A Keep: a short, finite session (most overdue first). The rest waits.
  const dose = dueCards.slice(0, DOSE_SIZE)
  const reviewDates = (historyRes.data ?? []).map((h) => h.reviewed_at as string)
  const today = dayKey(new Date(), tz)
  const reviewedToday = reviewDates.some((d) => dayKey(new Date(d), tz) === today)

  const memoryCards: (MemoryCard & { id: string })[] = allCards.map((c) => ({
    id: c.id,
    leitner_box: c.leitner_box,
    next_review_at: c.next_review_at,
    last_reviewed_at: c.last_reviewed_at,
  }))

  return (
    <div className="space-y-2">
    <SessionClose />
    <TrainingSession
      initialCards={dose}
      remainingDue={dueCards.length - dose.length}
      memoryCards={memoryCards}
      streakBefore={streakDays(reviewDates)}
      reviewedToday={reviewedToday}
    />
    </div>
  )
}
