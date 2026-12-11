create index if not exists market_credit_transactions_user_id_idx
  on public.market_credit_transactions (user_id);

create index if not exists market_purchases_paid_by_idx
  on public.market_purchases (paid_by);

drop policy if exists "Users can view their credit history"
  on public.market_credit_transactions;

create policy "Users can view their credit history"
  on public.market_credit_transactions
  for select
  to authenticated
  using (user_id = (select auth.uid()));
