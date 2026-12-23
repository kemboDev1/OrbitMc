-- Add optional gift_note message to market_purchases and support it in gifting/awarding RPCs.

alter table public.market_purchases
  add column if not exists gift_note text;

alter table public.market_purchases drop constraint if exists market_purchases_gift_note_check;
alter table public.market_purchases
  add constraint market_purchases_gift_note_check
  check (gift_note is null or char_length(gift_note) <= 240);

-- Update 4-arg purchase_market_listing (with optional gift_note) while preserving 3-arg compatibility.
create or replace function public.purchase_market_listing(
  item_id text,
  gift_to uuid,
  device_label text,
  gift_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  item public.market_listings%rowtype;
  target_user_id uuid;
  current_sparks integer;
  owner_free boolean;
  is_creator_gift boolean;
  paid integer := 0;
  sale_credit integer := 0;
  seller_credit integer := 0;
  seller_balance integer := 0;
  safe_device text;
  clean_note text := nullif(left(btrim(coalesce(gift_note, '')), 240), '');
begin
  if current_user_id is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;
  target_user_id := coalesce(gift_to, current_user_id);
  if target_user_id = current_user_id and gift_to is not null then raise exception using errcode = '22023', message = 'Choose another account'; end if;
  select exists (select 1 from private.orbit_admin_users a where a.user_id = current_user_id) into owner_free;
  select * into item from public.market_listings where id = item_id and active for update;
  if not found then raise exception using errcode = 'P0002', message = 'Item is unavailable'; end if;
  if gift_to is null and item.seller_id = current_user_id then raise exception using errcode = '22023', message = 'You already made this item'; end if;
  is_creator_gift := (gift_to is not null and item.seller_id = current_user_id);
  if exists (select 1 from public.market_purchases where buyer_id = target_user_id and market_purchases.listing_id = item_id and revoked_at is null) then
    raise exception using errcode = '23505', message = 'Already in collection';
  end if;
  insert into public.market_wallets (user_id) values (current_user_id), (target_user_id) on conflict (user_id) do nothing;
  if not owner_free and not is_creator_gift then
    select sparks into current_sparks from public.market_wallets where user_id = current_user_id for update;
    if current_sparks < item.price then raise exception using errcode = 'P0001', message = 'Not enough credits'; end if;
    update public.market_wallets set sparks = sparks - item.price where user_id = current_user_id;
    paid := item.price;
    safe_device := case when device_label in ('iOS · Safari','Android · Chrome','Windows · Chrome','Windows · Edge','macOS · Safari','macOS · Chrome','Linux · Chrome','Boshqa qurilma') then device_label else 'Boshqa qurilma' end;
    insert into public.market_credit_transactions(user_id,amount,source,device_label) values (current_user_id,-paid,'purchase',safe_device);
  end if;
  insert into public.market_purchases (buyer_id, listing_id, gifted_by, paid_amount, paid_by, gift_note)
  values (
    target_user_id,
    item.id,
    case when target_user_id = current_user_id then null else current_user_id end,
    paid,
    case when paid > 0 then current_user_id else null end,
    case when target_user_id = current_user_id then null else clean_note end
  )
  on conflict (buyer_id,listing_id) do update set
    gifted_by = excluded.gifted_by,
    paid_amount = excluded.paid_amount,
    paid_by = excluded.paid_by,
    gift_note = excluded.gift_note,
    revoked_at = null,
    refund_amount = null,
    created_at = now();
  update public.market_listings set sales = sales + 1 where id = item.id;
  if not owner_free and not is_creator_gift and item.seller_id is not null and item.seller_id <> current_user_id then
    sale_credit := floor(item.price * 0.85)::integer;
    select sparks into seller_balance from public.market_wallets where user_id = item.seller_id for update;
    seller_credit := least(99999 - seller_balance, sale_credit);
    update public.market_wallets set sparks = sparks + seller_credit where user_id = item.seller_id;
    if seller_credit > 0 then
      insert into public.market_credit_transactions(user_id,amount,source) values(item.seller_id,seller_credit,'creator_sale');
    end if;
  end if;
end $$;

-- Update admin_gift_shop_listing to support optional gift_note.
create or replace function public.admin_gift_shop_listing(
  target_user_id uuid,
  target_listing_id text,
  gift_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_note text := nullif(left(btrim(coalesce(gift_note, '')), 240), '');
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
  insert into public.market_purchases (buyer_id, listing_id, gifted_by, gift_note)
  values (target_user_id, target_listing_id, auth.uid(), clean_note)
  on conflict (buyer_id, listing_id) do nothing;
  if not found then raise exception using errcode = '23505', message = 'The account already owns this item'; end if;
end;
$$;

-- Update mentor_award_badge to support optional gift_note.
create or replace function public.mentor_award_badge(
  target_user_id uuid,
  target_listing_id text,
  gift_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  actor_role text := public.current_academy_role();
  item public.market_listings%rowtype;
  clean_note text := nullif(left(btrim(coalesce(gift_note, '')), 240), '');
begin
  if actor_id is null or actor_role not in ('admin', 'mentor') then
    raise exception using errcode = '42501', message = 'Mentor or admin access required';
  end if;
  if target_user_id = actor_id then
    raise exception using errcode = '22023', message = 'Choose another account';
  end if;
  select * into item from public.market_listings
  where id = target_listing_id and kind = 'badge' and active;
  if not found then
    raise exception using errcode = 'P0002', message = 'Badge is unavailable';
  end if;
  if actor_role = 'mentor' and item.seller_id <> actor_id then
    raise exception using errcode = '42501', message = 'Mentors can only award badges they created';
  end if;
  insert into public.market_purchases (buyer_id, listing_id, gifted_by, gift_note)
  values (target_user_id, target_listing_id, actor_id, clean_note)
  on conflict (buyer_id, listing_id) do nothing;
  if not found then
    raise exception using errcode = '23505', message = 'The account already owns this badge';
  end if;
end;
$$;

-- Include gift_note in get_public_profile_details response.
create or replace function public.get_public_profile_details(target_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  hide_senders boolean := false;
  show_birthday boolean := false;
  birth_date_val text := null;
  gifts_json jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;

  select coalesce(p.hide_gift_senders, false) into hide_senders
  from public.profiles p where p.id = target_user_id;

  select coalesce(
    (select jsonb_agg(jsonb_build_object(
      'listing_id', mp.listing_id,
      'listing_name', ml.name,
      'listing_kind', ml.kind,
      'gift_note', mp.gift_note,
      'from_id', case when hide_senders and target_user_id <> auth.uid() then null else mp.gifted_by end,
      'from_username', case when hide_senders and target_user_id <> auth.uid() then null else sp.username end,
      'from_name', case when hide_senders and target_user_id <> auth.uid() then null else sp.display_name end,
      'created_at', mp.created_at
    ) order by mp.created_at desc)
    from (
      select buyer_id, listing_id, gifted_by, gift_note, created_at
      from public.market_purchases
      where buyer_id = target_user_id and gifted_by is not null and revoked_at is null
      order by created_at desc
      limit 12
    ) mp
    join public.market_listings ml on ml.id = mp.listing_id
    left join public.profiles sp on sp.id = mp.gifted_by
    ), '[]'::jsonb
  ) into gifts_json;

  return jsonb_build_object(
    'birth_date', birth_date_val,
    'birthday_visible', show_birthday,
    'hide_gift_senders', hide_senders,
    'gifts', gifts_json
  );
end;
$$;

revoke all on function public.get_public_profile_details(uuid) from public, anon;
grant execute on function public.get_public_profile_details(uuid) to authenticated;
