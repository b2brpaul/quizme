import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { getI18n } from "@/lib/i18n/server"
import { TextSettings } from "@/components/par-coeur/text-settings"
import { DeleteTextButton } from "@/components/par-coeur/delete-text-button"
import type { LearnText, TextPassage } from "@/types"

/** Text settings (audit UX lot 5): title, day J, kind, fix a passage, delete. */
export default async function TextSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { dict } = await getI18n()
  const t = dict.parCoeur

  const [textRes, passagesRes] = await Promise.all([
    supabase.from("texts").select("*").eq("id", id).maybeSingle(),
    supabase.from("text_passages").select("id, position, content, dialogue").eq("text_id", id).order("position", { ascending: true }),
  ])
  const text = textRes.data as LearnText | null
  if (!text) notFound()
  const passages = (passagesRes.data ?? []) as Pick<TextPassage, "id" | "position" | "content" | "dialogue">[]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={`/dashboard/par-coeur/${text.id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        {text.title}
      </Link>
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.settingsTitle}</h1>
      <TextSettings text={text} passages={passages} />
      <div className="border-t border-border pt-4">
        <DeleteTextButton textId={text.id} />
      </div>
    </div>
  )
}
