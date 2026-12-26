-- User-published lists + Sub 1K board (Dec 26, 2026).
-- user_lists: one published list per user — the list itself is a live view
--   of that user's main-board votes (entry_votes); the row just marks it
--   published. list_likes / list_comments belong to a published list.
-- sub1k_votes: votes on the Sub 1K board — same shape as entry_votes,
--   kept separate so they never touch the main list or personal rankings.
--   Notes (entry_descriptions) are shared with the main list.
-- Run once in the Supabase SQL editor (dashboard > SQL Editor).

create table if not exists public.user_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);
create table if not exists public.list_likes (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.user_lists(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (list_id, user_id)
);
create table if not exists public.list_comments (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.user_lists(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.sub1k_votes (
  id uuid primary key default gen_random_uuid(),
  entry_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  tier text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (entry_id, user_id)
);

alter table public.user_lists enable row level security;
alter table public.list_likes enable row level security;
alter table public.list_comments enable row level security;
alter table public.sub1k_votes enable row level security;

drop policy if exists user_lists_select on public.user_lists;
drop policy if exists user_lists_insert on public.user_lists;
drop policy if exists user_lists_update on public.user_lists;
drop policy if exists user_lists_delete on public.user_lists;
drop policy if exists list_likes_select on public.list_likes;
drop policy if exists list_likes_insert on public.list_likes;
drop policy if exists list_likes_delete on public.list_likes;
drop policy if exists list_comments_select on public.list_comments;
drop policy if exists list_comments_insert on public.list_comments;
drop policy if exists list_comments_update on public.list_comments;
drop policy if exists list_comments_delete on public.list_comments;
drop policy if exists sub1k_votes_select on public.sub1k_votes;
drop policy if exists sub1k_votes_insert on public.sub1k_votes;
drop policy if exists sub1k_votes_update on public.sub1k_votes;
drop policy if exists sub1k_votes_delete on public.sub1k_votes;

create policy user_lists_select on public.user_lists for select using (true);
create policy user_lists_insert on public.user_lists for insert with check (auth.uid() = user_id);
create policy user_lists_update on public.user_lists for update using (auth.uid() = user_id);
create policy user_lists_delete on public.user_lists for delete using (auth.uid() = user_id);
create policy list_likes_select on public.list_likes for select using (true);
create policy list_likes_insert on public.list_likes for insert with check (auth.uid() = user_id);
create policy list_likes_delete on public.list_likes for delete using (auth.uid() = user_id);
create policy list_comments_select on public.list_comments for select using (true);
create policy list_comments_insert on public.list_comments for insert with check (auth.uid() = user_id);
create policy list_comments_update on public.list_comments for update using (auth.uid() = user_id);
create policy list_comments_delete on public.list_comments for delete using (auth.uid() = user_id);
create policy sub1k_votes_select on public.sub1k_votes for select using (true);
create policy sub1k_votes_insert on public.sub1k_votes for insert with check (auth.uid() = user_id);
create policy sub1k_votes_update on public.sub1k_votes for update using (auth.uid() = user_id);
create policy sub1k_votes_delete on public.sub1k_votes for delete using (auth.uid() = user_id);

grant select on public.user_lists, public.list_likes, public.list_comments, public.sub1k_votes to anon, authenticated;
grant insert, update, delete on public.user_lists, public.list_likes, public.list_comments, public.sub1k_votes to authenticated;
