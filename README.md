# QuizMe

Spaced-repetition flashcard app with AI answer grading. Live at [quizme-peach.vercel.app](https://quizme-peach.vercel.app).

## Stack

- **Next.js 16** (App Router) + React 19 + Tailwind 4 + shadcn/ui
- **Supabase**: Google OAuth, Postgres with row-level security on all tables
- **Mistral API** (`mistral-small-latest` by default): judges free-text answers against the expected answer
- Leitner 7-box spaced repetition (intervals 1, 2, 4, 8, 16, 32, 64 days)
- Deployed on Vercel

## Key features

- Cards, nested folders, archive, search
- Training: free-text answers graded by AI (paraphrases and synonyms accepted); exact matches are caught client-side and cost nothing
- Graceful degradation: if the AI is unavailable or the daily quota is reached, the user self-evaluates
- Atomic review recording via the `record_review` Postgres RPC (card advance + history insert in one transaction)
- Per-user daily AI quota via the `ai_usage` table and `bump_ai_usage` RPC

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase anon key |
| `MISTRAL_API_KEY` | yes | API key from [console.mistral.ai](https://console.mistral.ai) |
| `MISTRAL_MODEL` | no | Defaults to `mistral-small-latest` |
| `AI_DAILY_EVAL_LIMIT` | no | Per-user daily AI evaluations, defaults to 30 |

See `.env.local.example`.

## Database migrations

Apply the files in `supabase/migrations/` in order in the Supabase SQL editor:

1. `001_initial_schema.sql` — tables, RLS, profile trigger
2. `002_add_archived_at.sql` — card archiving
3. `003_ai_usage_and_review_rpc.sql` — AI usage quota + atomic `record_review` RPC

## Local development

```bash
npm install
cp .env.local.example .env.local  # fill in your keys
npm run dev
```

## Security notes

- All tables are protected by RLS (`auth.uid() = user_id`)
- `/api/evaluate` validates its body (zod, 2000-char caps) and enforces a per-user daily quota
- The AI key lives only in server-side environment variables, never in the client
