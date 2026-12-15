-- Staff usernames are unique and managed only through the trusted staff-accounts Edge Function.
alter table public.staff_profiles
  add column if not exists username text;

create unique index if not exists staff_profiles_username_lower_uidx
  on public.staff_profiles (lower(username))
  where username is not null;

alter table public.staff_profiles
  add constraint staff_profiles_username_format_check
  check (username is null or username ~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{2,29}$');

comment on column public.staff_profiles.username is
  'Unique login username assigned by active management; null until provisioned.';
