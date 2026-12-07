create or replace function public.update_market_badge(
  item_id text,
  item_name text,
  item_about text,
  item_price integer,
  item_design jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;
  if char_length(btrim(item_name)) not between 1 and 40
    or char_length(btrim(item_about)) not between 3 and 160
    or item_price not between 10 and 9999
    or jsonb_typeof(item_design) is distinct from 'object'
    or pg_column_size(item_design) > 2048
    or coalesce(item_design->>'label', '') !~ '^[[:alnum:] _.-]{2,16}$'
    or coalesce(item_design->>'background', '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(item_design->>'foreground', '') !~ '^#[0-9A-Fa-f]{6}$'
    or coalesce(item_design->>'border', '') !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception using errcode = '22023', message = 'Badge design is invalid';
  end if;
  update public.market_listings
  set name = btrim(item_name), about = btrim(item_about), price = item_price, design = item_design
  where id = item_id and seller_id = current_user_id and kind = 'badge' and active;
  if not found then raise exception using errcode = '42501', message = 'Badge cannot be edited'; end if;
end;
$$;

revoke all on function public.update_market_badge(text, text, text, integer, jsonb) from public, anon;
grant execute on function public.update_market_badge(text, text, text, integer, jsonb) to authenticated;
