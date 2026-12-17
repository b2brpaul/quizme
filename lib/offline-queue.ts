import type { SupabaseClient } from "@supabase/supabase-js"

/**
 * Par cœur reviews made without a connection: kept on the device and sent
 * as soon as the network is back, so a Keep in the metro is not lost.
 */
export interface PendingReview {
  passageId: string
  success: boolean
  newBox: number
  patch: Record<string, unknown>
  tries: number
}

const KEY = "qm_pending_reviews"
const MAX_TRIES = 5

export function pendingReviews(): PendingReview[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as PendingReview[]
  } catch {
    return []
  }
}

function save(list: PendingReview[]) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list))
    else localStorage.removeItem(KEY)
  } catch {
    /* storage full or private mode */
  }
}

export function enqueueReview(r: Omit<PendingReview, "tries">) {
  // One pending review per passage: the latest wins.
  save([...pendingReviews().filter((p) => p.passageId !== r.passageId), { ...r, tries: 0 }])
}

/** Save one review: RPC (migration 011), else a plain update. True when stored. */
export async function sendReview(supabase: SupabaseClient, r: Omit<PendingReview, "tries">): Promise<boolean> {
  const { error: rpcError } = await supabase.rpc("record_passage_review", {
    p_passage_id: r.passageId,
    p_success: r.success,
    p_new_box: r.newBox,
    p_next_review_at: r.patch.next_review_at,
  })
  if (!rpcError) return true
  const { error } = await supabase.from("text_passages").update(r.patch).eq("id", r.passageId)
  return !error
}

/** Send what is waiting. Gives up on a review after a few failed tries. */
export async function flushReviews(supabase: SupabaseClient): Promise<number> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return 0
  const list = pendingReviews()
  if (list.length === 0) return 0
  const left: PendingReview[] = []
  let sent = 0
  for (const r of list) {
    if (await sendReview(supabase, r)) sent++
    else if (r.tries + 1 < MAX_TRIES) left.push({ ...r, tries: r.tries + 1 })
  }
  save(left)
  return sent
}
