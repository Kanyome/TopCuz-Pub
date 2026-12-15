create table if not exists public.system_settings (
 setting_key text primary key check (setting_key in ('business_profile','pos_preferences','inventory_alerts')),
 setting_value jsonb not null default '{}'::jsonb check (jsonb_typeof(setting_value)='object'),
 updated_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default now()
);
alter table public.system_settings enable row level security;
revoke all on public.system_settings from anon, public;
grant select,insert,update on public.system_settings to authenticated;
drop policy if exists "Managers can view system settings" on public.system_settings;
create policy "Managers can view system settings" on public.system_settings for select to authenticated using (private.has_staff_role(array['manager','owner']::text[]));
drop policy if exists "Managers can insert system settings" on public.system_settings;
create policy "Managers can insert system settings" on public.system_settings for insert to authenticated with check (private.has_staff_role(array['manager','owner']::text[]) and (updated_by is null or updated_by=(select auth.uid())));
drop policy if exists "Managers can update system settings" on public.system_settings;
create policy "Managers can update system settings" on public.system_settings for update to authenticated using (private.has_staff_role(array['manager','owner']::text[])) with check (private.has_staff_role(array['manager','owner']::text[]) and (updated_by is null or updated_by=(select auth.uid())));
create or replace function private.audit_system_setting_change()
returns trigger language plpgsql security definer set search_path=''
as $function$
declare v_actor uuid := (select auth.uid()); v_actor_name text; v_old jsonb; v_new jsonb;
begin
 if v_actor is null or not private.has_staff_role(array['manager','owner']::text[]) then raise exception 'Manager access required' using errcode='42501'; end if;
 select display_name into v_actor_name from public.staff_profiles where user_id=v_actor and is_active=true;
 if tg_op='INSERT' then v_old:=null; v_new:=jsonb_build_object('key',new.setting_key,'value',new.setting_value);
 else v_old:=jsonb_build_object('key',old.setting_key,'value',old.setting_value); v_new:=jsonb_build_object('key',new.setting_key,'value',new.setting_value); end if;
 new.updated_by:=v_actor; new.updated_at:=now();
 insert into public.pos_audit(action,detail,actor_id,actor_name) values('system_setting_changed',jsonb_build_object('before',v_old,'after',v_new),v_actor,v_actor_name);
 return new;
end; $function$;
revoke all on function private.audit_system_setting_change() from public,anon,authenticated;
drop trigger if exists audit_system_setting_change on public.system_settings;
create trigger audit_system_setting_change before insert or update on public.system_settings for each row execute function private.audit_system_setting_change();
