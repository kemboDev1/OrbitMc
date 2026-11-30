alter table public.profiles
  drop constraint if exists profiles_banner_format;

alter table public.profiles
  add constraint profiles_banner_format
  check (
    banner is null
    or banner ~ '^grad:[a-zA-Z0-9_-]{2,40}$'
    or banner ~ '^frame:[a-zA-Z0-9_.-]{2,120}$'
    or (char_length(banner) <= 500 and banner ~ '^https://[a-z0-9.-]+/storage/v1/object/public/uploads/[a-zA-Z0-9/_.-]+$')
    or (char_length(banner) <= 700000 and banner ~ '^data:image/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$')
  );

alter table public.profiles
  drop constraint if exists profiles_profile_tags_format;

alter table public.profiles
  add constraint profiles_profile_tags_format
  check (
    cardinality(profile_tags) <= 5
    and array_position(profile_tags, null::text) is null
    and char_length(array_to_string(profile_tags, ',')) <= 110
  );
