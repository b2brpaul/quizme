// Pure AI cost helpers (no server imports: unit-tested in tests/ai-cost.test.mjs).

export const AI_KINDS = ["import", "generate", "eval", "coach"] as const
export type AiKind = (typeof AI_KINDS)[number]

/** Typical cost of one action (micro-USD), used until the user has their own average. */
export const TYPICAL_COST_MICRO: Record<AiKind, number> = {
  eval: 100,
  coach: 300,
  generate: 3000,
  import: 2500,
}

/**
 * Cost of one call in micro-USD. Claude Haiku 5.5: $0.10 input / $0.50 output
 * per million tokens for prompts up to 100K tokens, $0.50 / $2.50 beyond.
 */
export function costMicroUsd(inputTokens: number, outputTokens: number): number {
  const long = inputTokens > 100_000
  return Math.ceil(inputTokens * (long ? 0.5 : 0.1) + outputTokens * (long ? 2.5 : 0.5))
}

/** Estimated number of actions of this kind still possible this month. */
export function remainingActions(leftMicro: number, calls: number, costMicro: number, kind: AiKind): number {
  const avg = calls >= 3 ? Math.max(costMicro / calls, 1) : TYPICAL_COST_MICRO[kind]
  return Math.max(0, Math.floor(leftMicro / avg))
}

