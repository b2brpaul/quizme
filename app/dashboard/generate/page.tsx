import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { GenerateForm } from "@/components/generate/generate-form"
import { Folder } from "@/types"

export const metadata = {
  title: "Generate cards — QuizMe",
}

export default async function GeneratePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { data: folders } = await supabase
    .from("folders")
    .select("id, name")
    .eq("user_id", user.id)
    .order("name")

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Generate cards with AI</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Paste your course notes, a summary or any study text. The AI turns it into
          flashcards you can edit before adding them to your deck.
        </p>
      </div>
      <GenerateForm folders={(folders ?? []) as Folder[]} />
    </div>
  )
}
