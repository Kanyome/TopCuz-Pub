-- Rate-limit public username login by a keyed hash of username + source IP.
create table if not exists private.staff_login_throttle (
  key_hash text primary key,
  attempts integer not null default 0,
  window_started_at timestamptz not null default now(),
  blocked_until timestamptz,
  updated_at timestamptz not null default now()
);

revoke all on table private.staff_login_throttle from public, anon, authenticated;

create or replace function public.topcuz_staff_login_throttle(p_key_hash text, p_action text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_attempts integer;
  v_window timestamptz;
  v_blocked timestamptz;
begin
  if p_key_hash is null or length(p_key_hash) <> 64 or p_action not in ('check','failure','success') then
    return false;
  end if;

  if p_action = 'check' then
    select attempts, window_started_at, blocked_until
      into v_attempts, v_window, v_blocked
      from private.staff_login_throttle
      where key_hash = p_key_hash;
    if not found then return true; end if;
    if v_blocked is not null and v_blocked > now() then return false; end if;
    if v_window < now() - interval '15 minutes' then return true; end if;
    return v_attempts < 8;
  elsif p_action = 'success' then
    update private.staff_login_throttle
      set attempts = 0, window_started_at = now(), blocked_until = null, updated_at = now()
      where key_hash = p_key_hash;
    return true;
  else
    insert into private.staff_login_throttle(key_hash, attempts, window_started_at, blocked_until, updated_at)
      values (p_key_hash, 1, now(), null, now())
    on conflict (key_hash) do update
      set attempts = case
            when private.staff_login_throttle.window_started_at < now() - interval '15 minutes' then 1
            else private.staff_login_throttle.attempts + 1
          end,
          window_started_at = case
            when private.staff_login_throttle.window_started_at < now() - interval '15 minutes' then now()
            else private.staff_login_throttle.window_started_at
          end,
          blocked_until = case
            when private.staff_login_throttle.window_started_at < now() - interval '15 minutes' then null
            when private.staff_login_throttle.attempts + 1 >= 8 then now() + interval '15 minutes'
            else private.staff_login_throttle.blocked_until
          end,
          updated_at = now()
      returning blocked_until into v_blocked;
    delete from private.staff_login_throttle where updated_at < now() - interval '1 day';
    return v_blocked is null or v_blocked <= now();
  end if;
end;
$function$;

revoke all on function public.topcuz_staff_login_throttle(text,text) from public, anon, authenticated;
grant execute on function public.topcuz_staff_login_throttle(text,text) to service_role;
