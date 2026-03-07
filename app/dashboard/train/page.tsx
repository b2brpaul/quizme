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

  // Get total card count (excluding archived)
  const { count: totalCards } = await supabase
    .from("cards")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("archived_at", null)

  // Get cards due for review (excluding archived)
  const { data: dueCards } = await supabase
    .from("cards")
    .select("*")
    .eq("user_id", user.id)
    .is("archived_at", null)
    .lte("next_review_at", new Date().toISOString())
    .order("next_review_at", { ascending: true })

  if (!totalCards || totalCards === 0) {
    return <EmptyState hasCards={false} />
  }

  if (!dueCards || dueCards.length === 0) {
    return <EmptyState hasCards={true} />
  }

  return <TrainingSession initialCards={dueCards as Card[]} />
}
