-- 005 — Channel attribution (?via= invite links) + admin overview
-- Lets Paul know WHO signed up, from WHICH channel (Discord/forums posts)
-- and what they do. No third-party analytics, zero cost.

alter table public.profiles
  add column if not exists signup_channel text;

alter table public.profiles
  add column if not exists is_admin boolean not null default false;

-- ============================================================
-- admin_get_overview(): per-user activity summary.
-- Security-definer: readable ONLY by profiles.is_admin = true,
-- everyone else gets 'not_admin' (the app then shows a 404).
-- ============================================================
create or replace function public.admin_get_overview()
returns jsonb
language plpgsql
security definer
as $$
declare
  v_admin boolean;
begin
  select coalesce(is_admin, false) into v_admin
  from public.profiles where id = auth.uid();

  if not v_admin then
    raise exception 'not_admin';
  end if;

  return (
    select jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'email', p.email,
        'first_name', p.first_name,
        'created_at', p.created_at,
        'signup_channel', p.signup_channel,
        'plan', p.plan,
        'cards', (select count(*) from public.cards c
                  where c.user_id = p.id and c.archived_at is null),
        'reviews', (select count(*) from public.review_history rh
                    where rh.user_id = p.id),
        'ai_evals', (select coalesce(sum(u.evals), 0) from public.ai_usage u
                     where u.user_id = p.id),
        'ai_generations', (select coalesce(sum(u.generations), 0) from public.ai_usage u
                           where u.user_id = p.id),
        'last_activity', (select max(rh.reviewed_at) from public.review_history rh
                          where rh.user_id = p.id)
      ) order by p.created_at desc
    )
    from public.profiles p
  );
end;
$$;

revoke execute on function public.admin_get_overview() from anon, public;
grant execute on function public.admin_get_overview() to authenticated;

-- ============================================================
-- AFTER RUNNING THIS MIGRATION, give yourself admin rights (once):
--   update public.profiles set is_admin = true where email = 'paulbdc@gmail.com';
-- ============================================================
