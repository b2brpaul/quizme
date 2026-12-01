-- 007 — Web Push subscriptions (VAPID, zéro coût, zéro tiers)
-- Daily reminder push "X cartes à réviser ce soir" for installed PWA users
-- (Android/Chrome, desktop; iOS 16.4+ once added to the home screen).
-- Keys live in Vercel env vars (NEXT_PUBLIC_VAPID_PUBLIC_KEY + VAPID_PRIVATE_KEY),
-- NEVER in the repo. The cron reads targets through a security-definer RPC
-- executable only by the service_role key (used by the server-side cron route).

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  locale text not null default 'fr' check (locale in ('fr', 'en')),
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

create policy "users insert own push subscription"
  on public.push_subscriptions for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "users read own push subscription"
  on public.push_subscriptions for select
  to authenticated
  using (auth.uid() = user_id);

create policy "users delete own push subscription"
  on public.push_subscriptions for delete
  to authenticated
  using (auth.uid() = user_id);

create index if not exists push_subs_user_idx
  on public.push_subscriptions (user_id);

-- ============================================================
-- cron_push_targets(): one row per push subscription with the
-- number of cards due today and whether the user already
-- reviewed today (no nagging if the session is done).
-- Executable ONLY by the service_role (server cron route).
-- ============================================================
create or replace function public.cron_push_targets()
returns jsonb
language sql
security definer
as $$
  select coalesce(jsonb_agg(row_to_json(t) order by t.endpoint), '[]'::jsonb)
  from (
    select
      ps.endpoint,
      ps.p256dh,
      ps.auth,
      ps.locale,
      (select count(*) from public.cards c
        where c.user_id = ps.user_id
          and c.archived_at is null
          and c.next_review_at <= now()) as due,
      exists(
        select 1 from public.review_history rh
        where rh.user_id = ps.user_id
          and rh.reviewed_at >= date_trunc('day', now())
      ) as reviewed_today
    from public.push_subscriptions ps
  ) t;
$$;

revoke execute on function public.cron_push_targets() from anon, public, authenticated;
grant execute on function public.cron_push_targets() to service_role;
