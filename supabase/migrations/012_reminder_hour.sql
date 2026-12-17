-- 012 — Rappel à l'heure choisie (audit UX, lot 10) + profils verrouillés
-- Each user picks the hour of the daily reminder, in their own time zone.
-- The cron route is called every hour (pg_cron, migration 013) and sends
-- the reminder only to users whose local hour is now, once per local day.
-- Also closes a hole: users could update any column of their profile,
-- including plan and is_admin. They can now only change their own fields.
-- Idempotent: safe to run twice.

alter table public.profiles
  add column if not exists remind_hour smallint not null default 18,
  add column if not exists remind_tz text not null default 'Europe/Paris';

alter table public.profiles drop constraint if exists profiles_remind_hour_check;
alter table public.profiles
  add constraint profiles_remind_hour_check check (remind_hour between 0 and 23);

alter table public.push_subscriptions
  add column if not exists last_reminded_on date;

-- Profiles: column-level rights. plan, is_admin, email, id stay server-side.
revoke update on public.profiles from authenticated, anon;
grant update (first_name, avatar_url, signup_channel, remind_hour, remind_tz) on public.profiles to authenticated;
revoke insert on public.profiles from authenticated, anon;
grant insert (id, first_name, email, avatar_url) on public.profiles to authenticated;

-- A time zone Postgres knows, or Paris (an unknown name would make the
-- whole cron query fail).
create or replace function public.safe_tz(p_tz text)
returns text
language sql
stable
set search_path = public
as $$
  select coalesce((select name from pg_timezone_names where name = p_tz limit 1), 'Europe/Paris');
$$;

-- ============================================================
-- cron_push_targets(): now with the user's hour and local day.
-- Executable ONLY by the service_role (server cron route).
-- ============================================================
create or replace function public.cron_push_targets()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(row_to_json(t) order by t.endpoint), '[]'::jsonb)
  from (
    select
      ps.endpoint,
      ps.p256dh,
      ps.auth,
      ps.locale,
      p.remind_hour,
      extract(hour from now() at time zone public.safe_tz(p.remind_tz))::int as local_hour,
      (now() at time zone public.safe_tz(p.remind_tz))::date as local_date,
      (ps.last_reminded_on is not null
        and ps.last_reminded_on >= (now() at time zone public.safe_tz(p.remind_tz))::date) as reminded_today,
      (select count(*) from public.cards c
        where c.user_id = ps.user_id
          and c.archived_at is null
          and c.next_review_at <= now())
      + (select count(*) from public.text_passages tp
        where tp.user_id = ps.user_id
          and tp.leitner_box > 0
          and tp.next_review_at <= now()) as due,
      (exists(
        select 1 from public.review_history rh
        where rh.user_id = ps.user_id
          and (rh.reviewed_at at time zone public.safe_tz(p.remind_tz))::date
            = (now() at time zone public.safe_tz(p.remind_tz))::date
      ) or exists(
        select 1 from public.passage_history ph
        where ph.user_id = ps.user_id
          and (ph.reviewed_at at time zone public.safe_tz(p.remind_tz))::date
            = (now() at time zone public.safe_tz(p.remind_tz))::date
      )) as reviewed_today
    from public.push_subscriptions ps
    join public.profiles p on p.id = ps.user_id
  ) t;
$$;

revoke execute on function public.cron_push_targets() from anon, public, authenticated;
grant execute on function public.cron_push_targets() to service_role;
