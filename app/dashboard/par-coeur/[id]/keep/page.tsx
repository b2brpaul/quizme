import { notFound, redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { DoseSession } from "@/components/par-coeur/dose-session"
import { daysUntil, planDose, planSize, keepQueue, KEEP_SIZE } from "@/lib/par-coeur"
import { getTimeZone } from "@/lib/day-server"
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
  const tz = await getTimeZone()

  const [textRes, passagesRes] = await Promise.all([
    supabase.from("texts").select("*").eq("id", id).maybeSingle(),
    supabase.from("text_passages").select("*").eq("text_id", id).order("position", { ascending: true }),
  ])
  const text = textRes.data as LearnText | null
  if (!text) notFound()
  const passages = (passagesRes.data ?? []) as TextPassage[]

  const now = new Date()
  const plan = planDose(passages, text.target_date, now, tz)
  // One Keep: reviews first (they fade), then today's new passages, capped.
  let queue = keepQueue(plan)
  let remaining = planSize(plan) - queue.length
  if (queue.length === 0 && ahead) {
    const unseen = passages.filter((p) => p.leitner_box === 0)
    queue = unseen.slice(0, Math.min(KEEP_SIZE, 3))
    remaining = 0
  }
  if (queue.length === 0) redirect(`/dashboard/par-coeur/${id}`)

  return (
    <DoseSession
      textId={text.id}
      title={text.title}
      daysLeft={daysUntil(text.target_date, now, tz)}
      remaining={remaining}
      targetDate={text.target_date}
      kind={text.kind}
      queue={queue}
      allPassages={passages}
    />
  )
}
