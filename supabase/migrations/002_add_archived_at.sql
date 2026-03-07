-- Add archived_at column to cards
alter table public.cards
  add column if not exists archived_at timestamptz default null;

create index if not exists idx_cards_archived_at on public.cards(user_id, archived_at);
