import { redirect } from "next/navigation"

// Old URL ("Dose" was renamed "Keep"): keep links and bookmarks working.
export default async function OldDosePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ahead?: string }>
}) {
  const { id } = await params
  const { ahead } = await searchParams
  redirect(`/dashboard/par-coeur/${id}/keep${ahead ? "?ahead=1" : ""}`)
}
