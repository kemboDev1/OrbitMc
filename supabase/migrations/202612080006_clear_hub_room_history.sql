create or replace function public.clear_hub_room_history(target_room_id text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted_count integer;
begin
  if auth.uid() is null or not exists (
    select 1
    from public.hub_rooms as room
    join public.hubs as hub on hub.id = room.hub_id
    join public.hub_members as member on member.hub_id = hub.id
    where room.id = target_room_id
      and member.user_id = auth.uid()
      and member.role in ('owner', 'mod')
      and hub.owner_id is not null
  ) then
    raise exception using errcode = '42501', message = 'Room history management is not allowed';
  end if;

  delete from public.hub_messages
  where room_id = target_room_id;
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.clear_hub_room_history(text) from public, anon;
grant execute on function public.clear_hub_room_history(text) to authenticated;

notify pgrst, 'reload schema';
