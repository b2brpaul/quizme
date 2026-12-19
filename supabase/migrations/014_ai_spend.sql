-- 014 — Per-user AI spend (real cost) and monthly budget gauges
-- Every AI call records its real cost (micro-USD, from the token counts the
-- API returns) per user, per month and per kind of action. The routes refuse
-- new AI calls once the plan's monthly budget is spent; the account page
-- shows the gauges. Budgets live in the app (env), not here.

create table if not exists public.ai_spend (
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null,                 -- first day of the month (UTC)
  kind text not null check (kind in ('eval', 'generate', 'import', 'coach')),
  calls integer not null default 0,
  cost_micro bigint not null default 0, -- micro-USD (1e-6 $)
  updated_at timestamptz not null default now(),
  primary key (user_id, month, kind)
);

alter table public.ai_spend enable row level security;

drop policy if exists "ai_spend_select_own" on public.ai_spend;
create policy "ai_spend_select_own" on public.ai_spend
  for select to authenticated using (user_id = auth.uid());

-- No insert/update/delete policy: writes only through record_ai_spend().
revoke insert, update, delete on public.ai_spend from authenticated, anon;

-- record_ai_spend: adds one call and its cost to the caller's current month.
-- A user can only ever increase their own spend (cost must be >= 0).
create or replace function public.record_ai_spend(p_kind text, p_cost_micro bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if p_kind not in ('eval', 'generate', 'import', 'coach') then
    raise exception 'invalid_kind';
  end if;
  if p_cost_micro is null or p_cost_micro < 0 or p_cost_micro > 10000000 then
    raise exception 'invalid_cost';
  end if;

  insert into public.ai_spend (user_id, month, kind, calls, cost_micro)
  values (v_user, date_trunc('month', now() at time zone 'utc')::date, p_kind, 1, p_cost_micro)
  on conflict (user_id, month, kind)
  do update set calls = public.ai_spend.calls + 1,
                cost_micro = public.ai_spend.cost_micro + excluded.cost_micro,
                updated_at = now();
end;
$$;

revoke execute on function public.record_ai_spend(text, bigint) from anon, public;
grant execute on function public.record_ai_spend(text, bigint) to authenticated;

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
