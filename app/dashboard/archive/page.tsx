import { createClient } from "@/lib/supabase/server"
import { ArchivedCardList } from "@/components/knowledge/archived-card-list"
import { Card } from "@/types"
import { BackToCards } from "@/components/layout/back-to-cards"

export default async function ArchivePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data: cards } = await supabase
    .from("cards")
    .select("*, folder:folders(id, name, user_id, parent_folder_id, created_at, updated_at)")
    .eq("user_id", user.id)
    .not("archived_at", "is", null)
    .order("archived_at", { ascending: false })

  return (
    <div className="space-y-3">
      <BackToCards />
      <ArchivedCardList initialCards={(cards ?? []) as Card[]} />
    </div>
  )
}
