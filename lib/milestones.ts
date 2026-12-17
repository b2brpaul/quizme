/** Sober milestones on a text's mastery: a few steps, then "ready for day J". */
export const MILESTONES = [25, 50, 75] as const
export const READY_AT = 90

/** The highest milestone crossed between two mastery values, if any. */
export function crossedMilestone(before: number, after: number): number | null {
  const all = [...MILESTONES, READY_AT]
  const crossed = all.filter((m) => before < m && after >= m)
  return crossed.length ? crossed[crossed.length - 1] : null
}
