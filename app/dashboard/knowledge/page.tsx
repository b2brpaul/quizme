import { createClient } from "@/lib/supabase/server"
import { CardList } from "@/components/knowledge/card-list"
import { LibraryTabs } from "@/components/layout/library-tabs"
import { Card, Folder } from "@/types"
import { isDueToday } from "@/lib/day"
import { getTimeZone } from "@/lib/day-server"

export default async function KnowledgePage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>
}) {
  const { new: openCreate } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null
  const tz = await getTimeZone()

  const [{ data: cards }, { data: folders }] = await Promise.all([
    supabase
      .from("cards")
      .select(
        "*, folder:folders(id, name, user_id, parent_folder_id, created_at, updated_at)"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("folders")
      .select("*")
      .eq("user_id", user.id)
      .order("name"),
  ])

  const allCards = (cards ?? []) as Card[]
  const activeCards = allCards.filter((c) => !c.archived_at)
  const now = new Date()
  const dueCount = activeCards.filter((c) => isDueToday(c.next_review_at, now, tz)).length

  return (
    <div className="space-y-4">
    <LibraryTabs />
    <CardList
      initialCards={activeCards}
      initialFolders={(folders ?? []) as Folder[]}
      dueCount={dueCount}
      openCreate={openCreate === "1"}
    />
    </div>
  )
}
