create or replace function public.get_market_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  snapshot jsonb;
begin
  if current_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in first';
  end if;

  insert into public.market_wallets(user_id)
  values (current_user_id)
  on conflict (user_id) do nothing;

  select jsonb_build_object(
    'listings', coalesce((
      select jsonb_agg(to_jsonb(l) order by l.created_at desc)
      from public.market_listings l
      where l.active
        or l.seller_id = current_user_id
        or exists (
          select 1
          from public.market_purchases p
          where p.buyer_id = current_user_id
            and p.listing_id = l.id
        )
        or public.is_orbit_owner()
        or exists (
          select 1
          from public.profiles p
          where p.id = current_user_id
            and p.role = 'admin'
        )
    ), '[]'::jsonb),
    'wallet', (
      select to_jsonb(w)
      from public.market_wallets w
      where w.user_id = current_user_id
    ),
    'purchases', coalesce((
      select jsonb_agg(to_jsonb(p) order by p.created_at desc)
      from public.market_purchases p
      where p.buyer_id = current_user_id
        and p.revoked_at is null
    ), '[]'::jsonb),
    'gift_totals', coalesce((
      select jsonb_object_agg(g.buyer_id::text, g.gift_count)
      from (
        select buyer_id, count(*)::integer as gift_count
        from public.market_purchases
        where gifted_by is not null
          and revoked_at is null
        group by buyer_id
      ) g
    ), '{}'::jsonb),
    'credit_history', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'amount', h.amount,
          'source', h.source,
          'device_label', h.device_label,
          'created_at', h.created_at
        )
        order by h.created_at desc
      )
      from (
        select amount, source, device_label, created_at
        from (
          select amount, source, device_label, created_at
          from public.market_credit_transactions
          where user_id = current_user_id
          union all
          select
            null::integer,
            'purchase'::text,
            null::text,
            created_at
          from public.market_purchases
          where paid_amount is null
            and revoked_at is null
            and (
              (buyer_id = current_user_id and gifted_by is null)
              or gifted_by = current_user_id
            )
        ) history
        order by created_at desc
        limit 100
      ) h
    ), '[]'::jsonb)
  ) into snapshot;

  return snapshot;
end;
$$;

revoke all on function public.get_market_snapshot() from public, anon;
grant execute on function public.get_market_snapshot() to authenticated;
