import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { GenerateForm } from "@/components/generate/generate-form"
import { Folder } from "@/types"
import { getI18n } from "@/lib/i18n/server"
import { BackToCards } from "@/components/layout/back-to-cards"

export async function generateMetadata() {
  const { dict } = await getI18n()
  return { title: dict.generate.metaTitle }
}

export default async function GeneratePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  const { dict } = await getI18n()
  const { data: folders } = await supabase
    .from("folders")
    .select("id, name")
    .eq("user_id", user.id)
    .order("name")

  return (
    <div className="max-w-3xl mx-auto">
      <BackToCards className="mb-3" />
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">{dict.generate.title}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {dict.generate.subtitle}
        </p>
      </div>
      <GenerateForm folders={(folders ?? []) as Folder[]} />
    </div>
  )
}
