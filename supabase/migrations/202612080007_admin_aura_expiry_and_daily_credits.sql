create or replace function public.claim_daily_market_sparks()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_day date := (now() at time zone 'utc')::date;
  reward integer := 25;
  previous_day date;
  tier text;
begin
  if current_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in first';
  end if;

  insert into public.market_wallets(user_id)
  values (current_user_id)
  on conflict (user_id) do nothing;

  select daily_claimed_on
  into previous_day
  from public.market_wallets
  where user_id = current_user_id
  for update;

  if previous_day = current_day then
    raise exception using errcode = '23505', message = 'Already claimed';
  end if;

  select aura_tier
  into tier
  from public.profiles
  where id = current_user_id
    and (aura_renews_at is null or aura_renews_at > now());

  reward := case tier
    when 'ember' then 200
    when 'flare' then 500
    when 'nova' then 1200
    else 25
  end;

  update public.market_wallets
  set sparks = least(99999, sparks + reward),
      daily_claimed_on = current_day
  where user_id = current_user_id;

  insert into public.market_credit_transactions(user_id, amount, source)
  values (current_user_id, reward, 'daily_reward');

  return reward;
end;
$$;

revoke all on function public.claim_daily_market_sparks() from public, anon;
grant execute on function public.claim_daily_market_sparks() to authenticated;

create or replace function public.admin_set_user_aura(
  target_user_id uuid,
  next_tier text,
  expires_at timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_orbit_owner() then
    raise exception using errcode = '42501', message = 'Owner only';
  end if;

  if next_tier is not null and next_tier not in ('ember', 'flare', 'nova') then
    raise exception using errcode = '22023', message = 'Invalid subscription tier';
  end if;

  if next_tier is null and expires_at is not null then
    raise exception using errcode = '22023', message = 'Expiry requires a subscription tier';
  end if;

  if expires_at is not null and expires_at <= now() then
    raise exception using errcode = '22023', message = 'Expiry must be in the future';
  end if;

  update public.profiles
  set aura_tier = next_tier,
      aura_cycle = case when next_tier is null then null else 'month' end,
      aura_renews_at = expires_at
  where id = target_user_id;

  if not found then
    raise exception using errcode = 'P0002', message = 'Profile not found';
  end if;
end;
$$;

revoke all on function public.admin_set_user_aura(uuid, text, timestamptz) from public, anon;
grant execute on function public.admin_set_user_aura(uuid, text, timestamptz) to authenticated;
