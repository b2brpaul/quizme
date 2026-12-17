/** Rehearsal results and resume point, kept on the device (no migration). */
export interface RehearsalRecord {
  last?: { at: string; ok: number; n: number; full: boolean }
  /** Line index to resume from, set when the user leaves mid-way. */
  resume?: number
}

const key = (textId: string) => `qm_rehearsal_${textId}`

export function readRehearsal(textId: string): RehearsalRecord {
  try {
    return JSON.parse(localStorage.getItem(key(textId)) ?? "{}") as RehearsalRecord
  } catch {
    return {}
  }
}

export function writeRehearsal(textId: string, patch: RehearsalRecord) {
  try {
    const cur = readRehearsal(textId)
    const next = { ...cur, ...patch }
    if (patch.resume === undefined && "resume" in patch) delete next.resume
    localStorage.setItem(key(textId), JSON.stringify(next))
  } catch {
    /* private mode: nothing saved */
  }
}
