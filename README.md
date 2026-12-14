# Keepla (ex-QuizMe)

Learn by heart what matters, for the day it matters. Spaced-repetition app with AI answer grading and AI card generation. Live at [quizme-peach.vercel.app](https://quizme-peach.vercel.app).

## Stack

- **Next.js 16** (App Router) + React 19 + Tailwind 4 + shadcn/ui
- **Supabase**: Google OAuth, Postgres with row-level security on all tables
- **Claude API** (Claude Haiku 5.5 by default, via `@anthropic-ai/sdk` and structured outputs): grades free-text answers and generates flashcards from pasted study text. All AI calls go through `lib/ai.ts`
- Leitner 7-box spaced repetition (intervals 1, 2, 4, 8, 16, 32, 64 days)
- Deployed on Vercel

## Key features

- Cards, nested folders, archive, search
- Training: free-text answers graded by AI (paraphrases accepted); exact matches are caught client-side and cost nothing; graceful fallback to self-evaluation
- AI card generation from pasted notes/course text (editable preview before saving)
- Stats page: streak, 30-day accuracy and volume, activity heatmap, box distribution, per-folder accuracy — all from `review_history`
- Import: Anki "Basic" text exports (`#separator`/`#html` headers, escaped newlines, HTML and media stripped), plain CSV or TSV — parsed entirely in the browser with an editable preview; respects the free-plan 100-card limit
- Export: download your cards as CSV (Excel-friendly) or JSON (keeps folders and Leitner state), all folders or a single one — data portability by design
- Freemium skeleton: `profiles.plan` (`free`/`pro`), per-user daily anti-abuse cap and monthly AI quotas, 100-card limit for free plans (DB trigger)

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase anon key |
| `ANTHROPIC_API_KEY` | yes | API key from [console.anthropic.com](https://console.anthropic.com) |
| `ANTHROPIC_MODEL` | no | Defaults to `claude-haiku-5-5` |
| `AI_DAILY_EVAL_LIMIT` | no | Anti-abuse: AI evaluations per user per day (default 60) |
| `AI_MONTHLY_EVAL_LIMIT` | no | Free-plan monthly AI evaluations (default 30) |
| `AI_MONTHLY_GEN_LIMIT` | no | Card generations per user per month (default 10) |

See `.env.local.example`.

## Database migrations

Apply the files in `supabase/migrations/` in order in the Supabase SQL editor:

1. `001_initial_schema.sql` — tables, RLS, profile trigger
2. `002_add_archived_at.sql` — card archiving
3. `003_ai_usage_and_review_rpc.sql` — AI usage table + atomic `record_review` RPC
4. `004_plans_and_monthly_quota.sql` — `profiles.plan`, monthly quotas (`bump_ai_quota`), free-plan 100-card limit

## Local development

```bash
npm install
cp .env.local.example .env.local  # fill in your keys
npm run dev
npm test                            # import/export parser suite (zero deps, Node 22+)
```

## Security notes

- All tables are protected by RLS (`auth.uid() = user_id`)
- `/api/evaluate` and `/api/generate` validate their body (zod) and enforce DB-backed daily/monthly quotas
- No function lets a user self-upgrade their plan: flipping `plan` to `pro` is a server-side operation reserved for the future payment integration
- The AI key lives only in server-side environment variables, never in the client
- Import parsing is client-side: the imported file never leaves the browser until the user saves
