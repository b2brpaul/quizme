import { createClient } from "@/lib/supabase/server"
import { CardList } from "@/components/knowledge/card-list"
import { Card, Folder } from "@/types"

export default async function KnowledgePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return null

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

  return (
    <CardList
      initialCards={(cards ?? []) as Card[]}
      initialFolders={(folders ?? []) as Folder[]}
    />
  )
}
