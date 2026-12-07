alter table public.profiles
  add column if not exists equipped_badge text;

grant update (equipped_badge)
  on table public.profiles
  to authenticated;

alter table public.market_listings
  drop constraint if exists market_listings_kind_check;

alter table public.market_listings
  add constraint market_listings_kind_check check (kind in ('theme', 'frame', 'bundle', 'stickers', 'badge'));

create or replace function public.create_market_listing(
  item_kind text,
  item_name text,
  item_about text,
  item_price integer,
  item_design jsonb
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  item_id text := 'm_' || replace(gen_random_uuid()::text, '-', '');
  cleaned_name text := btrim(item_name);
  cleaned_about text := btrim(item_about);
begin
  if current_user_id is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;
  if item_kind not in ('theme', 'frame', 'stickers', 'badge')
    or cleaned_name is null or char_length(cleaned_name) not between 1 and 40
    or cleaned_about is null or char_length(cleaned_about) not between 3 and 160
    or item_price not between 10 and 9999 or jsonb_typeof(item_design) <> 'object'
    or pg_column_size(item_design) > 2048 then
    raise exception using errcode = '22023', message = 'Listing details are invalid';
  end if;
  if (select count(*) from public.market_listings where seller_id = current_user_id and active) >= 12 then
    raise exception using errcode = '54000', message = 'Shop limit reached';
  end if;

  if item_kind = 'stickers' and (
    jsonb_typeof(item_design->'stickers') is distinct from 'array'
    or jsonb_array_length(item_design->'stickers') not between 6 and 12
    or exists (select 1 from jsonb_array_elements_text(item_design->'stickers') as st(value) where char_length(btrim(st.value)) not between 1 and 24)
  ) then raise exception using errcode = '22023', message = 'Sticker pack is invalid'; end if;

  if item_kind = 'theme' and (
    jsonb_typeof(item_design->'dark') is distinct from 'boolean'
    or coalesce(item_design->>'bg', '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(item_design->>'panel', '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(item_design->>'raised', '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(item_design->>'line', '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(item_design->>'accent', '') !~ '^#[0-9A-Fa-f]{6}$'
  ) then raise exception using errcode = '22023', message = 'Theme colors are invalid'; end if;

  if item_kind = 'frame' and (
    jsonb_typeof(item_design->'spin') is distinct from 'boolean'
    or jsonb_typeof(item_design->'colors') is distinct from 'array'
    or jsonb_array_length(item_design->'colors') not between 1 and 5
    or exists (select 1 from jsonb_array_elements_text(item_design->'colors') as color(value) where value !~ '^#[0-9A-Fa-f]{6}$')
  ) then raise exception using errcode = '22023', message = 'Frame colors are invalid'; end if;

  if item_kind = 'badge' and (
    coalesce(item_design->>'label', '') !~ '^[[:alnum:] _.-]{2,16}$'
    or coalesce(item_design->>'background', '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(item_design->>'foreground', '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(item_design->>'border', '') !~ '^#[0-9A-Fa-f]{6}$'
  ) then raise exception using errcode = '22023', message = 'Badge design is invalid'; end if;

  insert into public.market_listings (id, seller_id, kind, name, about, price, design)
  values (item_id, current_user_id, item_kind, cleaned_name, cleaned_about, item_price, item_design);
  return item_id;
end;
$$;

revoke all on function public.create_market_listing(text, text, text, integer, jsonb) from public, anon;
grant execute on function public.create_market_listing(text, text, text, integer, jsonb) to authenticated;
