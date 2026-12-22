-- 67Hour 雲端同步。貼到 Supabase 的 SQL Editor 執行一次即可。
create table if not exists public.progress (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  constraint progress_size check (pg_column_size(state) < 3000000)
);
alter table public.progress enable row level security;
-- 每個人只能讀寫自己的那一列
create policy "own read"   on public.progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "own insert" on public.progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own update" on public.progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own delete" on public.progress for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.progress from anon;
grant select, insert, update, delete on public.progress to authenticated;
