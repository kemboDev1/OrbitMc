create table if not exists public.market_favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  listing_id text not null references public.market_listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create index if not exists market_favorites_listing_idx
  on public.market_favorites (listing_id);

alter table public.market_favorites enable row level security;
revoke all on public.market_favorites from anon, authenticated;

create or replace function public.toggle_market_favorite(target_listing_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  locked_listing_id text;
begin
  if current_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in first';
  end if;

  select l.id into locked_listing_id
  from public.market_listings l
  where l.id = target_listing_id and l.active
  for update;

  if locked_listing_id is null then
    raise exception using errcode = 'P0002', message = 'Active listing not found';
  end if;

  delete from public.market_favorites f
  where f.user_id = current_user_id and f.listing_id = target_listing_id;
  if found then
    return false;
  end if;

  insert into public.market_favorites (user_id, listing_id)
  values (current_user_id, target_listing_id);
  return true;
end;
$$;

create or replace function public.get_market_favorite_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in first';
  end if;

  return jsonb_build_object(
    'favorites', coalesce((
      select jsonb_agg(f.listing_id order by f.created_at desc)
      from public.market_favorites f
      where f.user_id = current_user_id
    ), '[]'::jsonb),
    'counts', coalesce((
      select jsonb_object_agg(counts.listing_id, counts.favorite_count)
      from (
        select f.listing_id, count(*)::integer as favorite_count
        from public.market_favorites f
        group by f.listing_id
      ) counts
    ), '{}'::jsonb)
  );
end;
$$;

revoke all on function public.toggle_market_favorite(text) from public, anon;
revoke all on function public.get_market_favorite_snapshot() from public, anon;
grant execute on function public.toggle_market_favorite(text) to authenticated;
grant execute on function public.get_market_favorite_snapshot() to authenticated;
