// AI answer evaluation — Mistral API (La Plateforme)
// Migrated from Anthropic Claude Haiku to the Mistral API (api.mistral.ai).
// On any error the caller falls back to self-evaluation (see /api/evaluate).

import { EvaluationResult } from "@/types"

const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions"

export async function evaluateAnswer(
  expectedAnswer: string,
  userAnswer: string
): Promise<EvaluationResult> {
  const prompt = `You are a friendly flashcard coach. Evaluate if the user's answer matches the expected answer.

Rules:
- Accept different phrasing, reasonable typos, or partial answers that show understanding.
- Be strict on factual accuracy: wrong facts, numbers, or names = incorrect.
- Missing critical info = incorrect.

Expected: ${expectedAnswer}
User answered: ${userAnswer}

Reply ONLY with valid JSON, no markdown:
{"is_correct": true/false, "explanation": "One casual, encouraging sentence under 12 words."}`

  const response = await fetch(MISTRAL_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.MISTRAL_API_KEY}`,
    },
    body: JSON.stringify({
      model: process.env.MISTRAL_MODEL || "mistral-small-latest",
      max_tokens: 256,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content: prompt }],
    }),
  })

  if (!response.ok) {
    throw new Error(`Mistral API error ${response.status}`)
  }

  const data = await response.json()
  const raw: string | undefined = data.choices?.[0]?.message?.content
  if (!raw) {
    throw new Error("Empty response from Mistral")
  }

  // Strip markdown code fences if the model wraps the JSON anyway
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim()
  const result = JSON.parse(cleaned) as EvaluationResult

  if (typeof result.is_correct !== "boolean" || typeof result.explanation !== "string") {
    throw new Error("Unexpected JSON shape from Mistral")
  }

  return result
}
