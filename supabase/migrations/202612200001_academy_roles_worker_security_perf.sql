-- Academy Roles (admin, mentor, student, worker), strict Worker isolation,
-- badge authoring/awarding, security hardening, and performance indexes.

-- 1. Migrate legacy 'member' / 'mod' roles to IT Academy roles and enforce CHECK constraint.
update public.profiles
set role = case
  when role = 'mod' then 'mentor'
  when role in ('student', 'mentor', 'worker', 'admin') then role
  else 'student'
end
where role is distinct from case
  when role = 'mod' then 'mentor'
  when role in ('student', 'mentor', 'worker', 'admin') then role
  else 'student'
end;

alter table public.profiles alter column role set default 'student';

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('student', 'mentor', 'worker', 'admin'));

-- 2. Helper function to inspect current user's academy role cleanly.
create or replace function public.current_academy_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.is_orbit_owner() then 'admin'
    else coalesce((select p.role from public.profiles p where p.id = auth.uid()), 'student')
  end;
$$;

revoke all on function public.current_academy_role() from public, anon;
grant execute on function public.current_academy_role() to authenticated;

-- 3. Update admin_set_user_role to support student, mentor, worker, admin (and map legacy member/mod).
create or replace function public.admin_set_user_role(target_user_id uuid, next_role text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_role text := case
    when next_role = 'member' then 'student'
    when next_role = 'mod' then 'mentor'
    else lower(btrim(next_role))
  end;
begin
  if not public.is_orbit_owner() then
    raise exception using errcode = '42501', message = 'Owner only';
  end if;
  if normalized_role not in ('student', 'mentor', 'worker', 'admin') then
    raise exception using errcode = '22023', message = 'Invalid role';
  end if;
  update public.profiles set role = normalized_role where id = target_user_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'Profile not found';
  end if;
  if normalized_role = 'admin' then
    insert into private.orbit_admin_users (user_id) values (target_user_id) on conflict (user_id) do nothing;
  elsif target_user_id <> auth.uid() then
    delete from private.orbit_admin_users where user_id = target_user_id;
  end if;
  return normalized_role;
end;
$$;

-- 4. Strictly block 'worker' role from sending direct messages (server-side defense-in-depth).
create or replace function private.reject_worker_direct_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  sender_role text;
begin
  select p.role into sender_role from public.profiles p where p.id = new.sender_id;
  if sender_role = 'worker' then
    raise exception using errcode = '42501', message = 'Worker accounts can only create assets in the Shop';
  end if;
  return new;
end;
$$;

drop trigger if exists reject_worker_direct_message on public.direct_messages;
create trigger reject_worker_direct_message
  before insert on public.direct_messages
  for each row execute function private.reject_worker_direct_message();

-- 5. Drop legacy unguarded 5-arg send_hub_message overload and enforce worker restriction in 9-arg version.
drop function if exists public.send_hub_message(text, text, text, text, uuid);

create or replace function public.send_hub_message(
  target_room_id text,
  message_body text,
  message_image text,
  message_sticker text,
  reply_id uuid,
  message_audio text default null,
  message_video text default null,
  message_video_round boolean default false,
  message_poll jsonb default null
)
returns public.hub_messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  room_kind text;
  member_role text;
  hub_locked boolean;
  created_message public.hub_messages;
  clean_body text := coalesce(btrim(message_body), '');
  storage_re text := '^https://[a-z0-9.-]+/storage/v1/object/public/uploads/[a-zA-Z0-9/_.-]+$';
begin
  if current_user_id is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;
  if public.current_academy_role() = 'worker' then
    raise exception using errcode = '42501', message = 'Worker accounts can only create assets in the Shop';
  end if;
  select r.kind, m.role, h.admin_locked into room_kind, member_role, hub_locked
  from public.hub_rooms r
  join public.hubs h on h.id = r.hub_id
  join public.hub_members m on m.hub_id = r.hub_id and m.user_id = current_user_id
  where r.id = target_room_id;
  if not found then raise exception using errcode = '42501', message = 'Room is unavailable'; end if;
  if coalesce(hub_locked, false) then raise exception using errcode = '42501', message = 'Hub is locked'; end if;
  if room_kind = 'broadcast' and member_role not in ('owner', 'mod') and public.current_academy_role() not in ('admin', 'mentor') then
    raise exception using errcode = '42501', message = 'Posting is not allowed';
  end if;
  if char_length(clean_body) > 4000
    or (clean_body = '' and message_image is null and message_sticker is null and message_audio is null and message_video is null and message_poll is null)
    or (message_image is not null and not ((char_length(message_image) <= 500 and message_image ~ storage_re) or (char_length(message_image) <= 900000 and message_image ~ '^data:image/(jpeg|gif);base64,[A-Za-z0-9+/=]+$')))
    or (message_audio is not null and not ((char_length(message_audio) <= 500 and message_audio ~ storage_re) or (char_length(message_audio) <= 900000 and message_audio ~* '^data:audio/(webm|mp4|ogg|mpeg|wav|aac)(;\s*codecs=[^;]+)?;base64,[A-Za-z0-9+/=]+$')))
    or (message_video is not null and not ((char_length(message_video) <= 500 and message_video ~ storage_re) or (char_length(message_video) <= 16500000 and message_video ~ '^data:video/[a-zA-Z0-9.+-]+(;[^,]+)?;base64,[A-Za-z0-9+/=]+$')))
    or (message_poll is not null and (jsonb_typeof(message_poll) is distinct from 'object' or jsonb_typeof(message_poll->'question') is distinct from 'string' or char_length(coalesce(message_poll->>'question','')) not between 1 and 160 or jsonb_typeof(message_poll->'options') is distinct from 'array' or coalesce(jsonb_array_length(message_poll->'options'),0) not between 2 and 6))
    or (message_sticker is not null and char_length(message_sticker) > 24) then
    raise exception using errcode = '22023', message = 'Message content is invalid';
  end if;
  if reply_id is not null and not exists (select 1 from public.hub_messages where id = reply_id and room_id = target_room_id) then
    raise exception using errcode = '22023', message = 'Reply target is unavailable';
  end if;
  insert into public.hub_messages (room_id, sender_id, body, image, audio, video, video_round, poll, sticker, reply_to)
  values (target_room_id, current_user_id, clean_body, message_image, message_audio, message_video, coalesce(message_video_round, false), message_poll, message_sticker, reply_id)
  returning * into created_message;
  return created_message;
end;
$$;

-- 6. Block 'worker' from creating/joining hubs and enforce admin_locked on joins; fix whitespace regex in create_hub.
create or replace function public.create_hub(hub_name text, hub_about text, hub_emoji text, hub_hue integer, hub_is_public boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  clean_name text := btrim(regexp_replace(hub_name, '\s+', ' ', 'g'));
  clean_about text := btrim(hub_about);
  new_hub_id text := 'h_' || replace(gen_random_uuid()::text, '-', '');
  new_invite text := replace(gen_random_uuid()::text, '-', '');
  hub_limit integer := 10;
begin
  if current_user_id is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;
  if public.current_academy_role() = 'worker' then
    raise exception using errcode = '42501', message = 'Worker accounts can only create assets in the Shop';
  end if;
  if clean_name is null or char_length(clean_name) not between 2 and 40 or char_length(clean_about) > 160 or char_length(hub_emoji) not between 1 and 8 or hub_hue not between 0 and 360 then
    raise exception using errcode = '22023', message = 'Hub details are invalid';
  end if;
  if exists (select 1 from private.orbit_admin_users a where a.user_id = current_user_id)
    or public.current_academy_role() = 'mentor' then
    hub_limit := case when public.is_orbit_owner() then 2147483647 else 100 end;
  else
    select case e.tier when 'pro' then 25 when 'orbit_max' then 100 else 10 end into hub_limit
    from private.user_plan_entitlements e where e.user_id = current_user_id;
    hub_limit := coalesce(hub_limit, 10);
  end if;
  if (select count(*) from public.hubs where owner_id = current_user_id) >= hub_limit then
    raise exception using errcode = '54000', message = 'Hub limit reached';
  end if;
  insert into public.hubs (id, owner_id, name, about, emoji, hue, is_public, invite_code)
  values (new_hub_id, current_user_id, clean_name, clean_about, hub_emoji, hub_hue, hub_is_public, new_invite);
  insert into public.hub_members (hub_id, user_id, role) values (new_hub_id, current_user_id, 'owner');
  insert into public.hub_rooms (id, hub_id, name) values (new_hub_id || '_general', new_hub_id, 'general');
  return new_hub_id;
end;
$$;

create or replace function public.join_public_hub(target_hub_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;
  if public.current_academy_role() = 'worker' then
    raise exception using errcode = '42501', message = 'Worker accounts can only create assets in the Shop';
  end if;
  if not exists (select 1 from public.hubs where id = target_hub_id and is_public and not coalesce(admin_locked, false)) then
    raise exception using errcode = 'P0002', message = 'Hub is unavailable';
  end if;
  insert into public.hub_members (hub_id, user_id, role) values (target_hub_id, auth.uid(), 'member')
  on conflict (hub_id, user_id) do nothing;
end;
$$;

create or replace function public.join_hub_by_invite(invite_token text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  found_hub_id text;
begin
  if current_user_id is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;
  if public.current_academy_role() = 'worker' then
    raise exception using errcode = '42501', message = 'Worker accounts can only create assets in the Shop';
  end if;
  select id into found_hub_id from public.hubs
  where invite_code = lower(btrim(invite_token)) and not coalesce(admin_locked, false);
  if found_hub_id is null then raise exception using errcode = 'P0002', message = 'Invite is unavailable'; end if;
  insert into public.hub_members (hub_id, user_id, role) values (found_hub_id, current_user_id, 'member')
  on conflict (hub_id, user_id) do nothing;
  return found_hub_id;
end;
$$;

-- 7. Enforce role rules on badge creation/editing and allow workers higher asset cap (50 active listings).
create or replace function public.create_market_listing(item_kind text, item_name text, item_about text, item_price integer, item_design jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  actor_role text := public.current_academy_role();
  item_id text := 'm_' || replace(gen_random_uuid()::text, '-', '');
  cleaned_name text := btrim(item_name);
  cleaned_about text := btrim(item_about);
  max_listings integer := case when actor_role in ('admin', 'worker') then 50 else 12 end;
begin
  if current_user_id is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;
  if item_kind = 'badge' and actor_role not in ('admin', 'mentor', 'worker') then
    raise exception using errcode = '42501', message = 'Only mentors, workers and admins can create badges';
  end if;
  if item_kind not in ('theme', 'frame', 'stickers', 'badge')
    or cleaned_name is null or char_length(cleaned_name) not between 1 and 40
    or cleaned_about is null or char_length(cleaned_about) not between 3 and 160
    or item_price not between 10 and 9999 or jsonb_typeof(item_design) <> 'object'
    or pg_column_size(item_design) > 2048 then
    raise exception using errcode = '22023', message = 'Listing details are invalid';
  end if;
  if (select count(*) from public.market_listings where seller_id = current_user_id and active) >= max_listings then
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

-- Allow admins to edit any badge too, while creators (mentor/worker) can edit their own.
create or replace function public.update_market_badge(item_id text, item_name text, item_about text, item_price integer, item_design jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  actor_role text := public.current_academy_role();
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
  where id = item_id
    and kind = 'badge'
    and active
    and (seller_id = current_user_id or actor_role = 'admin');
  if not found then raise exception using errcode = '42501', message = 'Badge cannot be edited'; end if;
end;
$$;

-- 8. Allow Mentors and Admins to award badges to Students for free (academy recognition!).
create or replace function public.mentor_award_badge(target_user_id uuid, target_listing_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  actor_role text := public.current_academy_role();
  item public.market_listings%rowtype;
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
  insert into public.market_purchases (buyer_id, listing_id, gifted_by)
  values (target_user_id, target_listing_id, actor_id)
  on conflict (buyer_id, listing_id) do nothing;
  if not found then
    raise exception using errcode = '23505', message = 'The account already owns this badge';
  end if;
end;
$$;

revoke all on function public.mentor_award_badge(uuid, text) from public, anon;
grant execute on function public.mentor_award_badge(uuid, text) to authenticated;

-- 9. Performance & Security Advisor Fixes
-- Explicit owner-scoped SELECT policy on market_favorites (writes go via toggle_market_favorite RPC).
drop policy if exists "Users can view their own favorites" on public.market_favorites;
create policy "Users can view their own favorites"
  on public.market_favorites
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Fix auth_rls_initplan on market_credit_transactions policy.
drop policy if exists "Users can view their credit history" on public.market_credit_transactions;
create policy "Users can view their credit history"
  on public.market_credit_transactions
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Add missing covering foreign-key indexes.
create index if not exists market_credit_transactions_user_id_idx
  on public.market_credit_transactions (user_id);

create index if not exists market_purchases_paid_by_idx
  on public.market_purchases (paid_by);

-- Tighten execute permissions on trigger helper function.
revoke execute on function public.prevent_locked_hub_activity() from public, anon, authenticated;
