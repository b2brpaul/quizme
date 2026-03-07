import Anthropic from '@anthropic-ai/sdk'
import { EvaluationResult } from '@/types'

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

export async function evaluateAnswer(
  expectedAnswer: string,
  userAnswer: string
): Promise<EvaluationResult> {
  const prompt = `You are an answer evaluator for a flashcard learning app. Compare the user's answer to the expected answer.

Rules:
- The user does NOT need to match word-for-word. Accept answers that demonstrate understanding of the core concept.
- Be reasonably lenient: typos, different phrasing, partial but substantially correct answers should be marked correct.
- Be strict on factual accuracy: wrong facts, wrong numbers, wrong names = incorrect.
- If the answer is partially correct but missing critical information, mark it incorrect.

Expected answer: ${expectedAnswer}
User's answer: ${userAnswer}

Respond ONLY with valid JSON, no markdown:
{"is_correct": true/false, "explanation": "Brief explanation of your evaluation"}`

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
