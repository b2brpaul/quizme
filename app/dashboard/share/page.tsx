import { redirect } from "next/navigation"

/**
 * Android share target (manifest `share_target`): text shared from another
 * app opens the new-text form, prefilled. A shared link is kept at the end
 * of the text so nothing is lost.
 */
export default async function SharePage({
  searchParams,
}: {
  searchParams: Promise<{ title?: string; text?: string; url?: string }>
}) {
  const { title = "", text = "", url = "" } = await searchParams
  const body = [text.trim(), url.trim() && !text.includes(url.trim()) ? url.trim() : ""].filter(Boolean).join("\n\n")
  const q = new URLSearchParams({ new: "1" })
  if (body) q.set("text", body.slice(0, 8000))
  if (title.trim()) q.set("title", title.trim().slice(0, 120))
  redirect(`/dashboard/par-coeur?${q.toString()}`)
}
