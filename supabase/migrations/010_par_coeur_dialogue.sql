-- Mode Par cœur, theatre: one card = a short dialogue sequence
-- (about 5 of the user's lines with the other parts that cue them).
alter table public.text_passages
  add column if not exists dialogue jsonb;
