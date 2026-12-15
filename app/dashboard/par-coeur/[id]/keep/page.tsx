import { notFound, redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { DoseSession } from "@/components/par-coeur/dose-session"
import { daysUntil, planDose, MIN_NEW_PER_DAY } from "@/lib/par-coeur"
import type { LearnText, TextPassage } from "@/types"

export default async function TextDosePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ahead?: string }>
}) {
  const { id } = await params
  const { ahead } = await searchParams
  const supabase = await createClient()

  const [textRes, passagesRes] = await Promise.all([
    supabase.from("texts").select("*").eq("id", id).maybeSingle(),
    supabase.from("text_passages").select("*").eq("text_id", id).order("position", { ascending: true }),
  ])
  const text = textRes.data as LearnText | null
  if (!text) notFound()
  const passages = (passagesRes.data ?? []) as TextPassage[]

  const now = new Date()
  const plan = planDose(passages, text.target_date, now)
  // Reviews first (they fade), then today's new passages in text order.
  let queue = [...plan.review, ...plan.fresh]
  if (queue.length === 0 && ahead) {
    queue = passages.filter((p) => p.leitner_box === 0).slice(0, MIN_NEW_PER_DAY)
  }
  if (queue.length === 0) redirect(`/dashboard/par-coeur/${id}`)

  return (
    <DoseSession
      textId={text.id}
      title={text.title}
      daysLeft={daysUntil(text.target_date, now)}
      queue={queue}
      allPassages={passages}
    />
  )
}
