-- 008 — Mode Par cœur (Keepla, étape 1)
-- A text to learn word for word before a dated day J, split into passages.
-- Each passage is a Leitner item of its own (same 7 boxes as cards),
-- kept apart from `cards` so the Mode Examens deck and Dose stay untouched.

create table if not exists public.texts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  kind text not null default 'other'
    check (kind in ('theatre', 'speech', 'oral', 'pitch', 'other')),
  target_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.text_passages (
  id uuid primary key default gen_random_uuid(),
  text_id uuid not null references public.texts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  position integer not null,
  content text not null check (char_length(content) between 1 and 2000),
  leitner_box integer not null default 0 check (leitner_box between 0 and 7),
  next_review_at timestamptz,
  last_reviewed_at timestamptz,
  review_count integer not null default 0,
  correct_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (text_id, position)
);

alter table public.texts enable row level security;
alter table public.text_passages enable row level security;

create policy "users manage own texts"
  on public.texts for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "users manage own text passages"
  on public.text_passages for all
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.texts t where t.id = text_id and t.user_id = auth.uid())
  );

create index if not exists texts_user_idx on public.texts (user_id, created_at desc);
create index if not exists text_passages_text_idx on public.text_passages (text_id, position);
create index if not exists text_passages_due_idx on public.text_passages (user_id, next_review_at);
