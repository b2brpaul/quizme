import { createClient } from "@/lib/supabase/server"
import { TrainingSession } from "@/components/train/training-session"
import { EmptyState } from "@/components/train/empty-state"
import { Card } from "@/types"
import { DOSE_SIZE, streakDays, type MemoryCard } from "@/lib/memory"

export default async function TrainPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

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
      .lte("next_review_at", new Date().toISOString())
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

  if (allCards.length === 0) {
    return <EmptyState hasCards={false} />
  }

  if (dueCards.length === 0) {
    return <EmptyState hasCards={true} />
  }

  // La Dose: a short, finite session (most overdue first). The rest waits.
  const dose = dueCards.slice(0, DOSE_SIZE)
  const reviewDates = (historyRes.data ?? []).map((h) => h.reviewed_at as string)
  const today = new Date().toISOString().slice(0, 10)
  const reviewedToday = reviewDates.some((d) => d.slice(0, 10) === today)

  const memoryCards: (MemoryCard & { id: string })[] = allCards.map((c) => ({
    id: c.id,
    leitner_box: c.leitner_box,
    next_review_at: c.next_review_at,
    last_reviewed_at: c.last_reviewed_at,
  }))

  return (
    <TrainingSession
      initialCards={dose}
      remainingDue={dueCards.length - dose.length}
      memoryCards={memoryCards}
      streakBefore={streakDays(reviewDates)}
      reviewedToday={reviewedToday}
    />
  )
}
