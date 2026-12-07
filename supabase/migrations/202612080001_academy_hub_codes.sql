alter table public.hubs
  add column if not exists group_code text;

alter table public.hubs
  drop constraint if exists hubs_group_code_format;
alter table public.hubs
  add constraint hubs_group_code_format
  check (group_code is null or group_code ~ '^[A-Z0-9]{2,12}$');
create index if not exists hubs_group_code_idx on public.hubs (group_code) where group_code is not null;

create or replace function public.set_hub_group_code(target_hub_id text, next_group_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_code text := nullif(upper(regexp_replace(btrim(coalesce(next_group_code, '')), '^#', '')), '');
begin
  if auth.uid() is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;
  if clean_code is not null and clean_code !~ '^[A-Z0-9]{2,12}$' then
    raise exception using errcode = '22023', message = 'Group code is invalid';
  end if;
  update public.hubs h set group_code = clean_code
  where h.id = target_hub_id and exists (
    select 1 from public.hub_members m
    where m.hub_id = h.id and m.user_id = auth.uid() and m.role in ('owner', 'mod')
  );
  if not found then raise exception using errcode = '42501', message = 'Hub access required'; end if;
end;
$$;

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
    'ownerId', h.owner_id, 'public', h.is_public, 'adminLocked', h.admin_locked, 'groupCode', h.group_code,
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

revoke all on function public.set_hub_group_code(text, text) from public, anon;
grant execute on function public.set_hub_group_code(text, text) to authenticated;
revoke all on function public.get_hub_snapshot() from public, anon;
grant execute on function public.get_hub_snapshot() to authenticated;
notify pgrst, 'reload schema';
