import type { SupabaseClient } from "@supabase/supabase-js"

export interface ActivityRow {
  reviewed_at: string
  ok: boolean
  /** Card reviews carry their card, passage reviews their text. */
  card_id?: string | null
  text_id?: string | null
}

/**
 * Every review, cards and Par cœur passages together, newest first.
 * Passage history needs migration 011: until it is applied the query
 * fails and only card reviews are returned, so nothing breaks.
 */
export async function loadActivity(supabase: SupabaseClient, userId: string, limit = 2000): Promise<ActivityRow[]> {
  const [cardsRes, passagesRes] = await Promise.all([
    supabase
      .from("review_history")
      .select("card_id, is_correct, reviewed_at")
      .eq("user_id", userId)
      .order("reviewed_at", { ascending: false })
      .limit(limit),
    supabase
      .from("passage_history")
      .select("text_id, success, reviewed_at")
      .eq("user_id", userId)
      .order("reviewed_at", { ascending: false })
      .limit(limit),
  ])
  const rows: ActivityRow[] = [
    ...(cardsRes.data ?? []).map((r) => ({ reviewed_at: r.reviewed_at as string, ok: !!r.is_correct, card_id: r.card_id as string })),
    ...(passagesRes.error ? [] : (passagesRes.data ?? [])).map((r) => ({
      reviewed_at: r.reviewed_at as string,
      ok: !!r.success,
      text_id: r.text_id as string,
    })),
  ]
  return rows.sort((a, b) => (a.reviewed_at < b.reviewed_at ? 1 : -1))
}
