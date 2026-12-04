create table if not exists public.account_login_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  device_name text not null check (char_length(device_name) between 1 and 120),
  user_agent text not null check (char_length(user_agent) <= 512),
  login_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  logged_out_at timestamptz
);

create index if not exists account_login_history_user_login_idx
  on public.account_login_history (user_id, login_at desc);

alter table public.account_login_history enable row level security;

create or replace function public.touch_account_login_history()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.login_at := pg_catalog.now();
    new.last_seen_at := pg_catalog.now();
  else
    new.last_seen_at := pg_catalog.now();
    if old.logged_out_at is not null then
      new.logged_out_at := old.logged_out_at;
    elsif new.logged_out_at is not null then
      new.logged_out_at := pg_catalog.now();
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.touch_account_login_history() from public, anon, authenticated;

drop trigger if exists touch_account_login_history on public.account_login_history;
create trigger touch_account_login_history
  before insert or update on public.account_login_history
  for each row execute function public.touch_account_login_history();

drop policy if exists "Users can read their own login history" on public.account_login_history;
create policy "Users can read their own login history"
  on public.account_login_history for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can record their own login history" on public.account_login_history;
create policy "Users can record their own login history"
  on public.account_login_history for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can update their own login history" on public.account_login_history;
create policy "Users can update their own login history"
  on public.account_login_history for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.account_login_history from public, anon, authenticated;
grant select on public.account_login_history to authenticated;
grant insert (id, user_id, device_name, user_agent) on public.account_login_history to authenticated;
grant update (last_seen_at, logged_out_at) on public.account_login_history to authenticated;
