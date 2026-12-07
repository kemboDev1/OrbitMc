-- Persist video messages and polls in remote direct messages and hub rooms.
alter table public.direct_messages add column if not exists video text;
alter table public.direct_messages add column if not exists video_round boolean not null default false;
alter table public.direct_messages add column if not exists poll jsonb;
alter table public.hub_messages add column if not exists video text;
alter table public.hub_messages add column if not exists video_round boolean not null default false;
alter table public.hub_messages add column if not exists poll jsonb;

grant insert (video, video_round, poll) on public.direct_messages to authenticated;

alter table public.direct_messages drop constraint if exists direct_messages_content;
alter table public.direct_messages add constraint direct_messages_content
  check (body <> '' or image is not null or sticker is not null or audio is not null or video is not null or poll is not null);
alter table public.direct_messages drop constraint if exists direct_messages_video_format;
alter table public.direct_messages add constraint direct_messages_video_format check (
  video is null
  or (char_length(video) <= 500 and video ~ '^https://[a-z0-9.-]+/storage/v1/object/public/uploads/[a-zA-Z0-9/_.-]+$')
  or (char_length(video) <= 16500000 and video ~ '^data:video/[a-zA-Z0-9.+-]+(;[^,]+)?;base64,[A-Za-z0-9+/=]+$')
);
alter table public.direct_messages drop constraint if exists direct_messages_poll_format;
alter table public.direct_messages add constraint direct_messages_poll_format check (
  poll is null or (
    jsonb_typeof(poll) is not distinct from 'object'
    and jsonb_typeof(poll->'question') is not distinct from 'string'
    and char_length(poll->>'question') between 1 and 160
    and jsonb_typeof(poll->'options') is not distinct from 'array'
    and jsonb_array_length(poll->'options') between 2 and 6
  )
);

alter table public.hub_messages drop constraint if exists hub_message_content;
alter table public.hub_messages add constraint hub_message_content
  check (body <> '' or image is not null or sticker is not null or audio is not null or video is not null or poll is not null);
alter table public.hub_messages drop constraint if exists hub_message_video_format;
alter table public.hub_messages add constraint hub_message_video_format check (
  video is null
  or (char_length(video) <= 500 and video ~ '^https://[a-z0-9.-]+/storage/v1/object/public/uploads/[a-zA-Z0-9/_.-]+$')
  or (char_length(video) <= 16500000 and video ~ '^data:video/[a-zA-Z0-9.+-]+(;[^,]+)?;base64,[A-Za-z0-9+/=]+$')
);
alter table public.hub_messages drop constraint if exists hub_message_poll_format;
alter table public.hub_messages add constraint hub_message_poll_format check (
  poll is null or (
    jsonb_typeof(poll) is not distinct from 'object'
    and jsonb_typeof(poll->'question') is not distinct from 'string'
    and char_length(poll->>'question') between 1 and 160
    and jsonb_typeof(poll->'options') is not distinct from 'array'
    and jsonb_array_length(poll->'options') between 2 and 6
  )
);

drop function if exists public.send_hub_message(text, text, text, text, uuid, text);
create function public.send_hub_message(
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
  created_message public.hub_messages;
  clean_body text := coalesce(btrim(message_body), '');
  storage_re text := '^https://[a-z0-9.-]+/storage/v1/object/public/uploads/[a-zA-Z0-9/_.-]+$';
begin
  if current_user_id is null then raise exception using errcode = '42501', message = 'Sign in first'; end if;
  select r.kind, m.role into room_kind, member_role
  from public.hub_rooms r join public.hub_members m on m.hub_id = r.hub_id and m.user_id = current_user_id
  where r.id = target_room_id;
  if not found then raise exception using errcode = '42501', message = 'Room is unavailable'; end if;
  if room_kind = 'broadcast' and member_role not in ('owner', 'mod') then raise exception using errcode = '42501', message = 'Posting is not allowed'; end if;
  if char_length(clean_body) > 4000
    or (clean_body = '' and message_image is null and message_sticker is null and message_audio is null and message_video is null and message_poll is null)
    or (message_image is not null and not ((char_length(message_image) <= 500 and message_image ~ storage_re) or (char_length(message_image) <= 900000 and message_image ~ '^data:image/(jpeg|gif);base64,[A-Za-z0-9+/=]+$')))
    or (message_audio is not null and not ((char_length(message_audio) <= 500 and message_audio ~ storage_re) or (char_length(message_audio) <= 900000 and message_audio ~* '^data:audio/(webm|mp4|ogg|mpeg|wav|aac)(;\s*codecs=[^;]+)?;base64,[A-Za-z0-9+/=]+$')))
    or (message_video is not null and not ((char_length(message_video) <= 500 and message_video ~ storage_re) or (char_length(message_video) <= 16500000 and message_video ~ '^data:video/[a-zA-Z0-9.+-]+(;[^,]+)?;base64,[A-Za-z0-9+/=]+$')))
    or (message_poll is not null and (jsonb_typeof(message_poll) is distinct from 'object' or jsonb_typeof(message_poll->'question') is distinct from 'string' or char_length(coalesce(message_poll->>'question','')) not between 1 and 160 or jsonb_typeof(message_poll->'options') is distinct from 'array' or coalesce(jsonb_array_length(message_poll->'options'),0) not between 2 and 6))
    or (message_sticker is not null and char_length(message_sticker) > 24) then
    raise exception using errcode = '22023', message = 'Message content is invalid';
  end if;
  if reply_id is not null and not exists (select 1 from public.hub_messages where id = reply_id and room_id = target_room_id) then raise exception using errcode = '22023', message = 'Reply target is unavailable'; end if;
  insert into public.hub_messages (room_id, sender_id, body, image, audio, video, video_round, poll, sticker, reply_to)
  values (target_room_id, current_user_id, clean_body, message_image, message_audio, message_video, coalesce(message_video_round,false), message_poll, message_sticker, reply_id)
  returning * into created_message;
  return created_message;
end;
$$;
revoke all on function public.send_hub_message(text, text, text, text, uuid, text, text, boolean, jsonb) from public, anon;
grant execute on function public.send_hub_message(text, text, text, text, uuid, text, text, boolean, jsonb) to authenticated;

create or replace function public.vote_direct_message_poll(message_id uuid, option_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.direct_messages dm set poll = jsonb_set(dm.poll, '{options}', (
    select jsonb_agg(case when poll_option.value->>'id' = option_id then jsonb_set(poll_option.value, '{votes}',
      (select coalesce(jsonb_agg(poll_vote.value), '[]'::jsonb) from jsonb_array_elements(coalesce(poll_option.value->'votes','[]'::jsonb)) poll_vote(value) where poll_vote.value #>> '{}' <> auth.uid()::text)
      || jsonb_build_array(auth.uid()::text), true) else poll_option.value end order by poll_option.ordinality)
    from jsonb_array_elements(dm.poll->'options') with ordinality poll_option(value, ordinality)
  ))
  where dm.id = message_id and dm.poll is not null and auth.uid() in (dm.sender_id, dm.recipient_id)
    and exists (select 1 from jsonb_array_elements(dm.poll->'options') o where o->>'id' = option_id);
  if not found then raise exception using errcode = '42501', message = 'Poll is unavailable'; end if;
end;
$$;
revoke all on function public.vote_direct_message_poll(uuid, text) from public, anon;
grant execute on function public.vote_direct_message_poll(uuid, text) to authenticated;

create or replace function public.vote_hub_message_poll(message_id uuid, option_id text, target_room_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.hub_messages hm set poll = jsonb_set(hm.poll, '{options}', (
    select jsonb_agg(case when poll_option.value->>'id' = option_id then jsonb_set(poll_option.value, '{votes}',
      (select coalesce(jsonb_agg(poll_vote.value), '[]'::jsonb) from jsonb_array_elements(coalesce(poll_option.value->'votes','[]'::jsonb)) poll_vote(value) where poll_vote.value #>> '{}' <> auth.uid()::text)
      || jsonb_build_array(auth.uid()::text), true) else poll_option.value end order by poll_option.ordinality)
    from jsonb_array_elements(hm.poll->'options') with ordinality poll_option(value, ordinality)
  ))
  where hm.id = message_id and hm.room_id = target_room_id and hm.poll is not null
    and exists (select 1 from public.hub_rooms r join public.hub_members m on m.hub_id = r.hub_id where r.id = hm.room_id and m.user_id = auth.uid())
    and exists (select 1 from jsonb_array_elements(hm.poll->'options') o where o->>'id' = option_id);
  if not found then raise exception using errcode = '42501', message = 'Poll is unavailable'; end if;
end;
$$;
revoke all on function public.vote_hub_message_poll(uuid, text, text) from public, anon;
grant execute on function public.vote_hub_message_poll(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
