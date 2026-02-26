-- QuizzMe — Initial Database Schema
-- Run this in your Supabase SQL editor

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================================
-- PROFILES
-- ============================================================
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  first_name text,
  email text,
  avatar_url text,
  created_at timestamptz default now()
);

-- ============================================================
-- FOLDERS
-- ============================================================
create table public.folders (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  parent_folder_id uuid references public.folders(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================================
-- CARDS
-- ============================================================
create table public.cards (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  folder_id uuid references public.folders(id) on delete set null,
  question text not null,
  answer text not null,
  -- Leitner system fields
  -- Box 0 = new/unseen, Box 1-7 = intervals of 1, 2, 4, 8, 16, 32, 64 days
  leitner_box integer default 0 check (leitner_box >= 0 and leitner_box <= 7),
  next_review_at timestamptz default now(),
  last_reviewed_at timestamptz,
  review_count integer default 0,
  correct_count integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================================
-- REVIEW HISTORY
-- ============================================================
create table public.review_history (
  id uuid default uuid_generate_v4() primary key,
  card_id uuid references public.cards(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  user_answer text not null,
  is_correct boolean not null,
  ai_explanation text,
  previous_box integer not null,
  new_box integer not null,
  reviewed_at timestamptz default now()
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table public.profiles enable row level security;
alter table public.folders enable row level security;
alter table public.cards enable row level security;
alter table public.review_history enable row level security;

-- Profiles policies
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Folders policies
create policy "Users can CRUD own folders"
  on public.folders for all
  using (auth.uid() = user_id);

-- Cards policies
create policy "Users can CRUD own cards"
  on public.cards for all
  using (auth.uid() = user_id);

-- Review history policies
create policy "Users can CRUD own reviews"
  on public.review_history for all
  using (auth.uid() = user_id);

-- ============================================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- ============================================================
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, first_name, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'given_name', new.raw_user_meta_data->>'name', 'User'),
    new.email,
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================
create index idx_cards_user_id on public.cards(user_id);
create index idx_cards_folder_id on public.cards(folder_id);
create index idx_cards_next_review on public.cards(user_id, next_review_at);
create index idx_folders_user_id on public.folders(user_id);
create index idx_review_history_card_id on public.review_history(card_id);
create index idx_review_history_user_id on public.review_history(user_id);
