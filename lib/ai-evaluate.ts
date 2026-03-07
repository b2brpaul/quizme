import Anthropic from '@anthropic-ai/sdk'
import { EvaluationResult } from '@/types'

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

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

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 256,
    messages: [
      {
        role: 'user',
        content: prompt,
      },
    ],
  })

  const content = message.content[0]
  if (content.type !== 'text') {
    throw new Error('Unexpected response type from Claude')
  }

  // Strip markdown code fences if Claude wraps the JSON
  const raw = content.text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  const result = JSON.parse(raw) as EvaluationResult
  return result
}
