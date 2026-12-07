alter table public.market_purchases
  add column if not exists paid_amount integer,
  add column if not exists paid_by uuid references public.profiles(id) on delete set null,
  add column if not exists revoked_at timestamptz,
  add column if not exists refund_amount integer;

create table if not exists public.market_credit_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null check (amount <> 0),
  source text not null check (source in ('purchase','creator_sale','daily_reward','top_up','admin_grant','refund','seller_reversal')),
  device_label text,
  created_at timestamptz not null default now()
);
alter table public.market_credit_transactions enable row level security;
drop policy if exists "Users can view their credit history" on public.market_credit_transactions;
create policy "Users can view their credit history" on public.market_credit_transactions
  for select to authenticated using (user_id = auth.uid());
revoke all on public.market_credit_transactions from anon, authenticated;
grant select on public.market_credit_transactions to authenticated;
revoke all on sequence public.market_credit_transactions_id_seq from anon, authenticated;

create or replace function public.purchase_market_listing(item_id text, gift_to uuid, device_label text)
returns void language plpgsql security definer set search_path = '' as $$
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
  insert into public.market_purchases (buyer_id, listing_id, gifted_by, paid_amount, paid_by)
  values (target_user_id, item.id, case when target_user_id = current_user_id then null else current_user_id end, paid, case when paid > 0 then current_user_id else null end)
  on conflict (buyer_id,listing_id) do update set gifted_by=excluded.gifted_by, paid_amount=excluded.paid_amount, paid_by=excluded.paid_by, revoked_at=null, refund_amount=null, created_at=now();
  update public.market_listings set sales = sales + 1 where id = item.id;
  if not owner_free and not is_creator_gift and item.seller_id is not null and item.seller_id <> current_user_id then
    sale_credit := floor(item.price * 0.85)::integer;
    select sparks into seller_balance from public.market_wallets where user_id=item.seller_id for update;
    seller_credit := least(99999-seller_balance,sale_credit);
    update public.market_wallets set sparks = sparks + seller_credit where user_id = item.seller_id;
    if seller_credit > 0 then insert into public.market_credit_transactions(user_id,amount,source) values(item.seller_id,seller_credit,'creator_sale'); end if;
  end if;
end $$;
revoke all on function public.purchase_market_listing(text,uuid,text) from public, anon;
grant execute on function public.purchase_market_listing(text,uuid,text) to authenticated;

create or replace function public.purchase_market_listing(item_id text, gift_to uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare headers jsonb; device text;
begin
  begin headers:=coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb; exception when others then headers:='{}'::jsonb; end;
  device:=headers->>'x-orbit-device';
  perform public.purchase_market_listing(item_id,gift_to,device);
end $$;
revoke all on function public.purchase_market_listing(text,uuid) from public,anon;
grant execute on function public.purchase_market_listing(text,uuid) to authenticated;

create or replace function public.remove_market_listing(listing_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  item public.market_listings%rowtype;
  purchase record;
  refund integer;
  clawback integer;
  seller_balance integer;
begin
  if actor is null then raise exception using errcode='42501', message='Sign in first'; end if;
  select * into item from public.market_listings where id=listing_id for update;
  if not found or (item.seller_id <> actor and not public.is_orbit_owner() and not exists(select 1 from public.profiles where id=actor and role='admin')) then raise exception using errcode='42501', message='Not allowed'; end if;
  if not item.active then return; end if;
  update public.market_listings set active=false where id=listing_id;
  update public.profiles set equipped_frame=null where equipped_frame=listing_id;
  update public.profiles set equipped_theme=null where equipped_theme=listing_id;
  update public.profiles set equipped_stickers=null where equipped_stickers=listing_id;
  update public.profiles set equipped_badge=null where equipped_badge=listing_id;
  for purchase in
    select * from public.market_purchases where market_purchases.listing_id=remove_market_listing.listing_id and revoked_at is null for update
  loop
    refund := case when purchase.paid_amount is null then 0 else floor(purchase.paid_amount*0.5)::integer end;
    update public.market_purchases set revoked_at=now(),refund_amount=refund where buyer_id=purchase.buyer_id and market_purchases.listing_id=remove_market_listing.listing_id;
    if refund > 0 and purchase.paid_by is not null then
      if item.seller_id is not null and item.seller_id <> purchase.paid_by then
        insert into public.market_wallets(user_id) values(item.seller_id) on conflict(user_id) do nothing;
        select sparks into seller_balance from public.market_wallets where user_id=item.seller_id for update;
        clawback := least(seller_balance,refund);
        update public.market_wallets set sparks=sparks-clawback where user_id=item.seller_id;
        if clawback>0 then insert into public.market_credit_transactions(user_id,amount,source) values(item.seller_id,-clawback,'seller_reversal'); end if;
      end if;
      insert into public.market_wallets(user_id) values(purchase.paid_by) on conflict(user_id) do nothing;
      update public.market_wallets set sparks=least(99999,sparks+refund) where user_id=purchase.paid_by;
      insert into public.market_credit_transactions(user_id,amount,source) values(purchase.paid_by,refund,'refund');
    end if;
  end loop;
end $$;
revoke all on function public.remove_market_listing(text) from public,anon;
grant execute on function public.remove_market_listing(text) to authenticated;

create or replace function public.get_market_snapshot()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare current_user_id uuid:=auth.uid(); snapshot jsonb;
begin
  if current_user_id is null then raise exception using errcode='42501',message='Sign in first'; end if;
  insert into public.market_wallets(user_id) values(current_user_id) on conflict(user_id) do nothing;
  select jsonb_build_object(
    'listings',coalesce((select jsonb_agg(to_jsonb(l) order by l.created_at desc) from public.market_listings l where l.active or l.seller_id=current_user_id or exists(select 1 from public.market_purchases p where p.buyer_id=current_user_id and p.listing_id=l.id) or public.is_orbit_owner() or exists(select 1 from public.profiles p where p.id=current_user_id and p.role='admin')),'[]'::jsonb),
    'wallet',(select to_jsonb(w) from public.market_wallets w where w.user_id=current_user_id),
    'purchases',coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc) from public.market_purchases p where p.buyer_id=current_user_id and p.revoked_at is null),'[]'::jsonb),
    'gift_totals',coalesce((select jsonb_object_agg(g.buyer_id::text,g.gift_count) from (select buyer_id,count(*)::integer as gift_count from public.market_purchases where gifted_by is not null and revoked_at is null group by buyer_id) g),'{}'::jsonb),
    'credit_history',coalesce((select jsonb_agg(jsonb_build_object('amount',h.amount,'source',h.source,'device_label',h.device_label,'created_at',h.created_at) order by h.created_at desc) from (select amount,source,device_label,created_at from public.market_credit_transactions where user_id=current_user_id union all select null::integer,'purchase'::text,null::text,created_at from public.market_purchases where paid_amount is null and revoked_at is null and ((buyer_id=current_user_id and gifted_by is null) or gifted_by=current_user_id)) h order by h.created_at desc limit 100),'[]'::jsonb)
  ) into snapshot;
  return snapshot;
end $$;
revoke all on function public.get_market_snapshot() from public,anon;
grant execute on function public.get_market_snapshot() to authenticated;

create or replace function public.claim_daily_market_sparks()
returns integer language plpgsql security definer set search_path = '' as $$
declare current_user_id uuid:=auth.uid(); current_day date:=(now() at time zone 'utc')::date; reward integer:=25; previous_day date; tier text;
begin
  if current_user_id is null then raise exception using errcode='42501',message='Sign in first'; end if;
  insert into public.market_wallets(user_id) values(current_user_id) on conflict(user_id) do nothing;
  select daily_claimed_on into previous_day from public.market_wallets where user_id=current_user_id for update;
  if previous_day=current_day then raise exception using errcode='23505',message='Already claimed'; end if;
  select aura_tier into tier from public.profiles where id=current_user_id and aura_renews_at is not null and aura_renews_at>now();
  reward:=case tier when 'ember' then 40 when 'flare' then 60 when 'nova' then 85 else 25 end;
  insert into public.market_wallets(user_id,sparks,daily_claimed_on) values(current_user_id,reward,current_day)
  on conflict(user_id) do update set sparks=least(99999,public.market_wallets.sparks+reward),daily_claimed_on=current_day;
  insert into public.market_credit_transactions(user_id,amount,source) values(current_user_id,reward,'daily_reward');
  return reward;
end $$;
revoke all on function public.claim_daily_market_sparks() from public,anon;
grant execute on function public.claim_daily_market_sparks() to authenticated;

create or replace function public.admin_grant_sparks(target_user_id uuid, amount integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare next_balance integer; actual_delta integer;
begin
  if not public.is_orbit_owner() then raise exception using errcode='42501',message='Owner only'; end if;
  if amount is null or amount < -99999 or amount > 99999 then raise exception using errcode='22023',message='Invalid amount'; end if;
  insert into public.market_wallets(user_id,sparks) values(target_user_id,300) on conflict(user_id) do nothing;
  select sparks into next_balance from public.market_wallets where user_id=target_user_id for update;
  actual_delta:=greatest(0,least(99999,next_balance+amount))-next_balance;
  update public.market_wallets set sparks=next_balance+actual_delta where user_id=target_user_id returning sparks into next_balance;
  if actual_delta<>0 then insert into public.market_credit_transactions(user_id,amount,source) values(target_user_id,actual_delta,'admin_grant'); end if;
  return next_balance;
end $$;
revoke all on function public.admin_grant_sparks(uuid,integer) from public,anon;
grant execute on function public.admin_grant_sparks(uuid,integer) to authenticated;

