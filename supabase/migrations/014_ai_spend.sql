-- 014 — Per-user AI spend (real cost) and monthly budget gauges
-- Every AI call reserves an estimate, then records its real cost (micro-USD, from the token counts the
-- API returns) per user, per month and per kind of action. The routes refuse
-- new AI calls once the plan's monthly budget is spent; the account page
-- shows the gauges. Budgets live in the app (env), not here.

create table if not exists public.ai_spend (
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null,                 -- first day of the month (UTC)
  kind text not null check (kind in ('eval', 'generate', 'import', 'coach')),
  calls integer not null default 0,
  cost_micro bigint not null default 0, -- micro-USD (1e-6 $), real cost
  reserved_micro bigint not null default 0, -- estimates of calls in flight
  updated_at timestamptz not null default now(),
  primary key (user_id, month, kind)
);

alter table public.ai_spend enable row level security;

drop policy if exists "ai_spend_select_own" on public.ai_spend;
create policy "ai_spend_select_own" on public.ai_spend
  for select to authenticated using (user_id = auth.uid());

-- No insert/update/delete policy: writes only through reserve/settle_ai_spend().
revoke insert, update, delete on public.ai_spend from authenticated, anon;

-- Atomic budget gate. reserve_ai_spend locks the caller's month, refuses
-- when cost + calls in flight already reach the budget, otherwise books an
-- estimate for this call. settle_ai_spend then swaps the estimate for the
-- real cost. Parallel requests cannot all slip under the cap. A user calling
-- these directly can only add cost to their own row or clear their own
-- reservations (which only the routes use); real cost can never go down.
create or replace function public.reserve_ai_spend(p_kind text, p_estimate bigint, p_budget bigint)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_month date := date_trunc('month', now() at time zone 'utc')::date;
  v_used bigint;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if p_kind not in ('eval', 'generate', 'import', 'coach') then
    raise exception 'invalid_kind';
  end if;
  if p_estimate is null or p_estimate < 0 or p_estimate > 10000000 or p_budget is null then
    raise exception 'invalid_amount';
  end if;

  perform pg_advisory_xact_lock(hashtext('ai_spend:' || v_user::text));

  select coalesce(sum(cost_micro + reserved_micro), 0) into v_used
  from public.ai_spend where user_id = v_user and month = v_month;
  if v_used >= p_budget then
    return false;
  end if;

  insert into public.ai_spend (user_id, month, kind, reserved_micro)
  values (v_user, v_month, p_kind, p_estimate)
  on conflict (user_id, month, kind)
  do update set reserved_micro = public.ai_spend.reserved_micro + excluded.reserved_micro,
                updated_at = now();
  return true;
end;
$$;

create or replace function public.settle_ai_spend(p_kind text, p_estimate bigint, p_cost_micro bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_month date := date_trunc('month', now() at time zone 'utc')::date;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if p_kind not in ('eval', 'generate', 'import', 'coach') then
    raise exception 'invalid_kind';
  end if;
  if p_estimate is null or p_estimate < 0 or p_cost_micro is null or p_cost_micro < 0 or p_cost_micro > 10000000 then
    raise exception 'invalid_amount';
  end if;

  perform pg_advisory_xact_lock(hashtext('ai_spend:' || v_user::text));

  insert into public.ai_spend (user_id, month, kind, calls, cost_micro)
  values (v_user, v_month, p_kind, case when p_cost_micro > 0 then 1 else 0 end, p_cost_micro)
  on conflict (user_id, month, kind)
  do update set calls = public.ai_spend.calls + case when p_cost_micro > 0 then 1 else 0 end,
                cost_micro = public.ai_spend.cost_micro + excluded.cost_micro,
                reserved_micro = greatest(0, public.ai_spend.reserved_micro - p_estimate),
                updated_at = now();
end;
$$;

revoke execute on function public.reserve_ai_spend(text, bigint, bigint) from anon, public;
grant execute on function public.reserve_ai_spend(text, bigint, bigint) to authenticated;
revoke execute on function public.settle_ai_spend(text, bigint, bigint) from anon, public;
grant execute on function public.settle_ai_spend(text, bigint, bigint) to authenticated;

-- Admin view: this month's AI cost per user (admins only, like 005).
create or replace function public.admin_ai_spend()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not coalesce((select is_admin from public.profiles where id = auth.uid()), false) then
    raise exception 'not_admin';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object('user_id', user_id, 'calls', calls, 'cost_micro', cost_micro))
    from (
      select user_id, sum(calls)::int as calls, sum(cost_micro)::bigint as cost_micro
      from public.ai_spend
      where month = date_trunc('month', now() at time zone 'utc')::date
      group by user_id
    ) s
  ), '[]'::jsonb);
end;
$$;

revoke execute on function public.admin_ai_spend() from anon, public;
grant execute on function public.admin_ai_spend() to authenticated;
