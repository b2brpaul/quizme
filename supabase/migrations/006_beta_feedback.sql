-- 006 — Beta feedback loop
-- A "Ton avis" button in the app lets beta users rate QuizMe (1-5) and leave
-- a free-text comment. Paul reads everything in the Admin tab. Zero cost.

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  text text,
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

-- Users can submit their own feedback and read it back, nothing else.
create policy "users insert own feedback"
  on public.feedback for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "users read own feedback"
  on public.feedback for select
  to authenticated
  using (auth.uid() = user_id);

create index if not exists feedback_created_idx
  on public.feedback (created_at desc);

-- ============================================================
-- admin_get_feedback(): all feedback, newest first.
-- Security-definer: readable ONLY by profiles.is_admin = true,
-- everyone else gets 'not_admin' (the app hides the section).
-- ============================================================
create or replace function public.admin_get_feedback()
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
    select coalesce(jsonb_agg(
      jsonb_build_object(
        'id', f.id,
        'email', p.email,
        'first_name', p.first_name,
        'rating', f.rating,
        'text', f.text,
        'created_at', f.created_at
      ) order by f.created_at desc
    ), '[]'::jsonb)
    from public.feedback f
    join public.profiles p on p.id = f.user_id
  );
end;
$$;

revoke execute on function public.admin_get_feedback() from anon, public;
grant execute on function public.admin_get_feedback() to authenticated;
