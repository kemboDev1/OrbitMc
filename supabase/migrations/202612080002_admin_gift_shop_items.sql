create or replace function public.admin_gift_shop_listing(target_user_id uuid, target_listing_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not (
    public.is_orbit_owner()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  ) then
    raise exception using errcode = '42501', message = 'Admin access required';
  end if;
  if target_user_id = auth.uid() then
    raise exception using errcode = '22023', message = 'Choose another account';
  end if;
  if not exists (select 1 from public.market_listings l where l.id = target_listing_id and l.active) then
    raise exception using errcode = 'P0002', message = 'Shop item is unavailable';
  end if;
  insert into public.market_purchases (buyer_id, listing_id, gifted_by)
  values (target_user_id, target_listing_id, auth.uid())
  on conflict (buyer_id, listing_id) do nothing;
  if not found then raise exception using errcode = '23505', message = 'The account already owns this item'; end if;
end;
$$;

revoke all on function public.admin_gift_shop_listing(uuid, text) from public, anon;
grant execute on function public.admin_gift_shop_listing(uuid, text) to authenticated;
