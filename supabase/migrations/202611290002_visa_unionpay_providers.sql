alter table public.billing_orders
  drop constraint if exists billing_orders_provider_check;

alter table public.billing_orders
  add constraint billing_orders_provider_check
  check (provider in ('visa', 'unionpay', 'stripe', 'lemonsqueezy', 'click', 'payme', 'sandbox'));
