import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { ImportForm } from "@/components/import/import-form"
import { ExportForm } from "@/components/import/export-form"
import { ExportCard } from "@/lib/import-export"

export const metadata = {
  title: "Import / Export — QuizMe",
}

export default async function ImportExportPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const [{ data: folders }, { data: cards }, { data: profile }] = await Promise.all([
    supabase
      .from("folders")
      .select("id, name")
      .eq("user_id", user.id)
      .order("name"),
    supabase
      .from("cards")
      .select(
        "question, answer, folder_id, leitner_box, next_review_at, review_count, correct_count, archived_at"
      )
      .eq("user_id", user.id)
      .order("created_at"),
    supabase.from("profiles").select("plan").eq("id", user.id).single(),
  ])

  const allCards = cards ?? []
  const activeCards = allCards.filter((c) => !c.archived_at)
  const folderList = (folders ?? []) as { id: string; name: string }[]
  const folderNames: Record<string, string> = Object.fromEntries(
    folderList.map((f) => [f.id, f.name])
  )
  // Fallback to "free" if the plan column is not migrated yet: the DB trigger
  // enforces the limit anyway, so the stricter default is safe.
  const plan = profile?.plan ?? "free"

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Import / Export</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Bring your Anki decks or CSV files into QuizMe — and take your data
          with you whenever you want.
        </p>
      </div>
      <ImportForm
        folders={folderList}
        plan={plan}
        currentCardCount={activeCards.length}
      />
      <ExportForm
        cards={activeCards as ExportCard[]}
        folderNames={folderNames}
      />
    </div>
  )
}
