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
 * Booked before a call, swapped for the real cost after it (reserve/settle,
 * migration 014). Close to the worst case of each route (max_tokens).
 */
export const RESERVE_MICRO: Record<AiKind, number> = {
  eval: 600,
  coach: 400,
  generate: 6000,
  import: 12000,
}

/** $ per million tokens [input, output], prompts up to 100K tokens. */
const PRICES: Record<string, [number, number]> = {
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-sonnet-5-5": [2, 10],
  "claude-opus-5-5": [4, 20],
}
/** Unknown model: charge at the most expensive current rate rather than under-count. */
const UNKNOWN_PRICE: [number, number] = [10, 50]

function priceOf(model: string): [number, number] {
  const known = Object.keys(PRICES).find((k) => model === k || model.startsWith(`${k}-`))
  return known ? PRICES[known] : UNKNOWN_PRICE
}

/**
 * Cost of one call in micro-USD, at the rates of the model that answered.
 * Claude Haiku 5.5: $0.10 / $0.50 per million tokens up to 100K input tokens,
 * $0.50 / $2.50 beyond.
 */
export function costMicroUsd(inputTokens: number, outputTokens: number, model = "claude-haiku-5-5"): number {
  let [inRate, outRate] = priceOf(model)
  if (inputTokens > 100_000 && inRate === 0.1) [inRate, outRate] = [0.5, 2.5]
  return Math.ceil(inputTokens * inRate + outputTokens * outRate)
}

/** Estimated number of actions of this kind still possible this month. */
export function remainingActions(leftMicro: number, calls: number, costMicro: number, kind: AiKind): number {
  const avg = calls >= 3 ? Math.max(costMicro / calls, 1) : TYPICAL_COST_MICRO[kind]
  return Math.max(0, Math.floor(leftMicro / avg))
}

