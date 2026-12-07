alter table public.hubs
  add column if not exists admin_locked boolean not null default false;

create or replace function public.admin_set_listing_active(target_listing_id text, next_active boolean)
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
  update public.market_listings set active = next_active where id = target_listing_id;
  if not found then raise exception using errcode = 'P0002', message = 'Listing not found'; end if;
end;
$$;

create or replace function public.admin_set_hub_locked(target_hub_id text, next_locked boolean)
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
  update public.hubs set admin_locked = next_locked where id = target_hub_id;
  if not found then raise exception using errcode = 'P0002', message = 'Hub not found'; end if;
end;
$$;

create or replace function public.prevent_locked_hub_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_hub text;
  locked boolean;
begin
  if tg_table_name = 'hub_members' then
    target_hub := new.hub_id;
  else
    select r.hub_id into target_hub from public.hub_rooms r where r.id = new.room_id;
  end if;
  select h.admin_locked into locked from public.hubs h where h.id = target_hub;
  if locked and not (
    public.is_orbit_owner()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  ) then
    raise exception using errcode = '42501', message = 'Hub is locked by an administrator';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_locked_hub_member_insert on public.hub_members;
create trigger prevent_locked_hub_member_insert before insert on public.hub_members
for each row execute function public.prevent_locked_hub_activity();
drop trigger if exists prevent_locked_hub_message_insert on public.hub_messages;
create trigger prevent_locked_hub_message_insert before insert on public.hub_messages
for each row execute function public.prevent_locked_hub_activity();

create or replace function public.get_hub_snapshot()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  snapshot jsonb;
begin
  if current_user_id is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', h.id, 'name', h.name, 'about', h.about, 'emoji', h.emoji, 'hue', h.hue,
    'ownerId', h.owner_id, 'public', h.is_public, 'adminLocked', h.admin_locked,
    'invite', h.invite_code, 'createdAt', extract(epoch from h.created_at) * 1000,
    'members', coalesce((select jsonb_object_agg(m.user_id::text, m.role) from public.hub_members m where m.hub_id = h.id), '{}'::jsonb),
    'rooms', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'kind', r.kind, 'topic', r.topic) order by r.created_at, r.id) from public.hub_rooms r where r.hub_id = h.id), '[]'::jsonb),
    'remote', true
  ) order by h.created_at desc), '[]'::jsonb) into snapshot
  from public.hubs h
  where h.is_public or h.owner_id = current_user_id
    or exists (select 1 from public.hub_members m where m.hub_id = h.id and m.user_id = current_user_id)
    or public.is_orbit_owner()
    or exists (select 1 from public.profiles p where p.id = current_user_id and p.role = 'admin');
  return snapshot;
end;
$$;

revoke all on function public.admin_set_listing_active(text, boolean) from public, anon;
revoke all on function public.admin_set_hub_locked(text, boolean) from public, anon;
revoke all on function public.prevent_locked_hub_activity() from public, anon, authenticated;
grant execute on function public.admin_set_listing_active(text, boolean) to authenticated;
grant execute on function public.admin_set_hub_locked(text, boolean) to authenticated;
revoke all on function public.get_hub_snapshot() from public, anon;
grant execute on function public.get_hub_snapshot() to authenticated;
