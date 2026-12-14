import { notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Rehearsal } from "@/components/par-coeur/rehearsal"
import type { ScriptLine } from "@/lib/par-coeur"
import type { LearnText } from "@/types"

const ME = "__me__"

export default async function RehearsalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data } = await supabase.from("texts").select("*").eq("id", id).maybeSingle()
  const text = data as LearnText | null
  if (!text) notFound()

  // Theatre: the whole scene, other parts read aloud. Otherwise: the user's
  // own text, passage by passage, as a full run-through before day J.
  let lines: ScriptLine[]
  let me: string
  if (text.script && text.character) {
    lines = text.script
    me = text.character
  } else {
    const { data: passages } = await supabase
      .from("text_passages")
      .select("content")
      .eq("text_id", id)
      .order("position", { ascending: true })
    lines = (passages ?? []).map((p) => ({ speaker: ME, text: p.content as string }))
    me = ME
  }
  if (lines.length === 0) notFound()

  return <Rehearsal textId={text.id} title={text.title} lines={lines} me={me} />
}
