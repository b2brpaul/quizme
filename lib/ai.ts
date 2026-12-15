// Single AI provider layer — Anthropic Claude API.
// Every AI call in the app goes through `generateJson`, so switching model or
// provider later means touching this file only.
//
// Model: Claude Haiku 5.5 by default (cheapest Claude model). Override with
// ANTHROPIC_MODEL. Structured outputs guarantee the JSON shape; zod re-checks it.

import Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"

export const DEFAULT_MODEL = "claude-haiku-5-5"

let client: Anthropic | null = null

function getClient(): Anthropic {
  if (!client) client = new Anthropic() // reads ANTHROPIC_API_KEY
  return client
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY)
}

type Effort = "low" | "medium" | "high"

export async function generateJson<T>(opts: {
  system: string
  /** Text, or content blocks (images, PDF documents, text) for vision/document input. */
  user: string | Anthropic.ContentBlockParam[]
  schema: z.ZodType<T>
  jsonSchema: Record<string, unknown>
  maxTokens: number
  effort?: Effort
  /** false = no thinking (plain transcription tasks: faster, cheaper). */
  thinking?: boolean
}): Promise<T> {
  const response = await getClient().messages.create({
    model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
    max_tokens: opts.maxTokens,
    system: opts.system,
    messages: [{ role: "user", content: opts.user }],
    ...(opts.thinking === false ? { thinking: { type: "disabled" as const } } : {}),
    output_config: {
      effort: opts.effort ?? "low",
      format: { type: "json_schema", schema: opts.jsonSchema },
    },
  })

  // One log line per call: tokens and cost, readable in Vercel runtime logs
  // (search "ai_usage"). Haiku 5.5: $0.10 / $0.50 per million tokens.
  const u = response.usage
  console.log(
    JSON.stringify({
      ai_usage: {
        model: response.model,
        input_tokens: u.input_tokens,
        output_tokens: u.output_tokens,
        cost_usd: Number(((u.input_tokens * 0.1 + u.output_tokens * 0.5) / 1e6).toFixed(5)),
        stop: response.stop_reason,
      },
    }),
  )

  if (response.stop_reason === "refusal") {
    throw new Error("AI refused the request")
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("AI response truncated")
  }

  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
  if (!text) throw new Error("Empty AI response")

  const parsed = opts.schema.safeParse(JSON.parse(text))
  if (!parsed.success) throw new Error("Unexpected JSON shape from AI")
  return parsed.data
}
