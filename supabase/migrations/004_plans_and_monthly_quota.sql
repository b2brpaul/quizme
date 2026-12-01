-- 004 — Plans (freemium skeleton), monthly AI quotas, free-plan card limit
-- No payment provider is wired: flipping a profile to 'pro' will be done
-- server-side when a PSP is chosen (Stripe webhook, phase 3). Nothing here
-- lets a user self-upgrade (no set_plan function exposed to authenticated).

-- ============================================================
-- PLAN ON PROFILES
-- ============================================================
alter table public.profiles
  add column if not exists plan text not null default 'free';

alter table public.profiles
  drop constraint if exists profiles_plan_check;

alter table public.profiles
  add constraint profiles_plan_check check (plan in ('free', 'pro'));

-- ============================================================
-- bump_ai_quota(p_kind): unified atomic counter.
--   p_kind = 'eval' -> increments evals + last_eval_at, returns day + month
--   p_kind = 'gen'  -> increments generations, returns month (day = 0)
-- Returns jsonb: {"day": <count today>, "month": <count this month>}
-- The legacy bump_ai_usage() from 003 is kept unchanged.
-- ============================================================
create or replace function public.bump_ai_quota(p_kind text)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_user uuid := auth.uid();
  v_day integer;
  v_month integer;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  if p_kind not in ('eval', 'gen') then
    raise exception 'invalid_kind';
  end if;

  if p_kind = 'eval' then
    insert into public.ai_usage (user_id, day, evals, last_eval_at)
    values (v_user, current_date, 1, now())
    on conflict (user_id, day)
    do update set evals = public.ai_usage.evals + 1, last_eval_at = now();

    select coalesce(sum(evals), 0) into v_month
    from public.ai_usage
    where user_id = v_user
      and day >= date_trunc('month', current_date)::date;

    select evals into v_day
    from public.ai_usage
    where user_id = v_user and day = current_date;
  else
    insert into public.ai_usage (user_id, day, generations)
    values (v_user, current_date, 1)
    on conflict (user_id, day)
    do update set generations = public.ai_usage.generations + 1;

    select coalesce(sum(generations), 0) into v_month
    from public.ai_usage
    where user_id = v_user
      and day >= date_trunc('month', current_date)::date;

    v_day := 0;
  end if;

  return jsonb_build_object('day', v_day, 'month', v_month);
end;
$$;

revoke execute on function public.bump_ai_quota(text) from anon, public;
grant execute on function public.bump_ai_quota(text) to authenticated;

-- ============================================================
-- FREE PLAN CARD LIMIT (100 cards, from the validated freemium offer)
-- Enforced in the database: the trigger raises 'free_card_limit_reached'.
-- ============================================================
create or replace function public.enforce_free_card_limit()
returns trigger
language plpgsql
security definer
as $$
declare
  v_plan text;
  v_count integer;
begin
  select plan into v_plan from public.profiles where id = new.user_id;

  if v_plan = 'free' then
    select count(*) into v_count from public.cards where user_id = new.user_id;
    if v_count >= 100 then
      raise exception 'free_card_limit_reached';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_free_card_limit on public.cards;
create trigger trg_free_card_limit
  before insert on public.cards
  for each row execute function public.enforce_free_card_limit();
