-- 009 — Mode Par cœur, étape 2: theatre mode
-- texts.script keeps the whole play (lines with speaker) for the rehearsal
-- and to change role later; texts.character is the user's role.
-- Each passage of a role carries its cue: the line said just before.
-- Additive only: nothing existing is modified.

alter table public.texts
  add column if not exists character text check (character is null or char_length(character) <= 80),
  add column if not exists script jsonb;

alter table public.text_passages
  add column if not exists cue text check (cue is null or char_length(cue) <= 4000),
  add column if not exists cue_speaker text check (cue_speaker is null or char_length(cue_speaker) <= 80);
