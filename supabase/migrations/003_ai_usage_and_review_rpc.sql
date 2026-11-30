-- 003 — AI usage tracking + atomic review recording
-- Fixes the two Phase 0 blockers:
--   1. /api/evaluate had no per-user quota: any logged-in user could burn the
--      AI provider key in a loop. The ai_usage table + bump_ai_usage() give a
--      hard, DB-backed daily cap per user.
--   2. saveReview updated the card and inserted history in two separate client
--      calls with no error handling: a card could advance a box while its
--      review_history row was lost. record_review() makes both writes atomic
--      and moves the counters server-side (no more client-side drift).

-- ============================================================
-- AI USAGE (one row per user per day)
-- ============================================================
create table public.ai_usage (
  user_id uuid references public.profiles(id) on delete cascade not null,
  day date default current_date not null,
  evals integer not null default 0,
  generations integer not null default 0,
  last_eval_at timestamptz,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;

create policy "Users can view own AI usage"
  on public.ai_usage for select
  using (auth.uid() = user_id);

create index idx_ai_usage_user_day on public.ai_usage(user_id, day);

-- ============================================================
-- bump_ai_usage(): atomic daily counter for AI evaluations.
-- Returns the count for today AFTER this call.
-- ============================================================
create or replace function public.bump_ai_usage()
returns integer
language plpgsql
security definer
as $$
declare
  v_user uuid := auth.uid();
  v_count integer;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  insert into public.ai_usage (user_id, day, evals, last_eval_at)
  values (v_user, current_date, 1, now())
  on conflict (user_id, day)
  do update set evals = public.ai_usage.evals + 1, last_eval_at = now();

  select evals into v_count
  from public.ai_usage
  where user_id = v_user and day = current_date;

  return v_count;
end;
$$;

revoke execute on function public.bump_ai_usage() from anon, public;
grant execute on function public.bump_ai_usage() to authenticated;

-- ============================================================
-- record_review(): atomically advance a card and log history.
-- Also increments review_count / correct_count server-side.
-- Intervals mirror lib/leitner.ts (0, 1, 2, 4, 8, 16, 32, 64 days).
-- ============================================================
create or replace function public.record_review(
  p_card_id uuid,
  p_user_answer text,
  p_is_correct boolean,
  p_explanation text,
  p_previous_box integer,
  p_new_box integer
)
returns void
language plpgsql
security definer
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  update public.cards set
    leitner_box = p_new_box,
    next_review_at = case p_new_box
      when 0 then now()
      when 1 then now() + interval '1 day'
      when 2 then now() + interval '2 days'
      when 3 then now() + interval '4 days'
      when 4 then now() + interval '8 days'
      when 5 then now() + interval '16 days'
      when 6 then now() + interval '32 days'
      when 7 then now() + interval '64 days'
      else now() + interval '1 day'
    end,
    last_reviewed_at = now(),
    review_count = public.cards.review_count + 1,
    correct_count = public.cards.correct_count + (case when p_is_correct then 1 else 0 end),
    updated_at = now()
  where id = p_card_id and user_id = v_user;

  if not found then
    raise exception 'card_not_found';
  end if;

  insert into public.review_history
    (card_id, user_id, user_answer, is_correct, ai_explanation, previous_box, new_box)
  values
    (p_card_id, v_user, p_user_answer, p_is_correct, p_explanation, p_previous_box, p_new_box);
end;
$$;

revoke execute on function public.record_review(uuid, text, boolean, text, integer, integer) from anon, public;
grant execute on function public.record_review(uuid, text, boolean, text, integer, integer) to authenticated;
