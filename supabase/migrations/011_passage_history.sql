-- 011 — Par cœur compte partout (audit UX, lot 3)
-- Every passage practised in a Keep is logged, like a card review, so the
-- streak, the activity heatmap, Progrès and the evening reminder see the
-- Par cœur work too. Idempotent: safe to run twice.

create table if not exists public.passage_history (
  id uuid primary key default gen_random_uuid(),
  passage_id uuid not null references public.text_passages(id) on delete cascade,
  text_id uuid not null references public.texts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  success boolean not null,
  previous_box integer not null,
  new_box integer not null,
  reviewed_at timestamptz not null default now()
);

alter table public.passage_history enable row level security;

drop policy if exists "users read own passage history" on public.passage_history;
create policy "users read own passage history"
  on public.passage_history for select
  to authenticated
  using (auth.uid() = user_id);

create index if not exists passage_history_user_idx on public.passage_history (user_id, reviewed_at desc);
create index if not exists passage_history_text_idx on public.passage_history (text_id, reviewed_at desc);

-- ============================================================
-- record_passage_review(): atomically advance a passage and log it.
-- The next review date is computed by the app (it is capped before day J).
-- ============================================================
create or replace function public.record_passage_review(
  p_passage_id uuid,
  p_success boolean,
  p_new_box integer,
  p_next_review_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_prev integer;
  v_text uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if p_new_box < 0 or p_new_box > 7 then
    raise exception 'bad_box';
  end if;

  select leitner_box, text_id into v_prev, v_text
  from public.text_passages
  where id = p_passage_id and user_id = v_user
  for update;

  if not found then
    raise exception 'passage_not_found';
  end if;

  update public.text_passages set
    leitner_box = p_new_box,
    next_review_at = p_next_review_at,
    last_reviewed_at = now(),
    review_count = review_count + 1,
    correct_count = correct_count + (case when p_success then 1 else 0 end)
  where id = p_passage_id;

  insert into public.passage_history (passage_id, text_id, user_id, success, previous_box, new_box)
  values (p_passage_id, v_text, v_user, p_success, v_prev, p_new_box);
end;
$$;

revoke execute on function public.record_passage_review(uuid, boolean, integer, timestamptz) from anon, public;
grant execute on function public.record_passage_review(uuid, boolean, integer, timestamptz) to authenticated;

-- ============================================================
-- cron_push_targets(): the evening reminder now counts passages due
-- today as well as cards, and a Keep of either kind counts as "done
-- today". Executable ONLY by the service_role (server cron route).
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
          and rh.reviewed_at >= date_trunc('day', now())
      ) or exists(
        select 1 from public.passage_history ph
        where ph.user_id = ps.user_id
          and ph.reviewed_at >= date_trunc('day', now())
      )) as reviewed_today
    from public.push_subscriptions ps
  ) t;
$$;

revoke execute on function public.cron_push_targets() from anon, public, authenticated;
grant execute on function public.cron_push_targets() to service_role;
