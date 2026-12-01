import { createClient } from "@/lib/supabase/server"
import { TrainingSession } from "@/components/train/training-session"
import { EmptyState } from "@/components/train/empty-state"
import { Card } from "@/types"

export default async function TrainPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  // Both queries in parallel (one server round-trip instead of two)
  const [countRes, dueRes] = await Promise.all([
    supabase
      .from("cards")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id),
    // Get cards due for review, filter archived client-side (works before migration)
    supabase
      .from("cards")
      .select("*")
      .eq("user_id", user.id)
      .lte("next_review_at", new Date().toISOString())
      .order("next_review_at", { ascending: true }),
  ])

  const totalCards = countRes.count
  const dueCardsRaw = dueRes.data

  const dueCards = (dueCardsRaw ?? []).filter((c: Record<string, unknown>) => !c.archived_at)

  if (!totalCards || totalCards === 0) {
    return <EmptyState hasCards={false} />
  }

  if (dueCards.length === 0) {
    return <EmptyState hasCards={true} />
  }

  return <TrainingSession initialCards={dueCards as Card[]} />
}
