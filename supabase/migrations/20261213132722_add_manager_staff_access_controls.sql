create or replace function private.manage_staff_member(p_user_id uuid,p_is_active boolean,p_role text)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v_actor uuid := (select auth.uid()); v_actor_name text; v_actor_is_owner boolean; v_target_name text; v_old_active boolean; v_old_role text; v_new jsonb;
begin
  if v_actor is null or not private.has_staff_role(array['manager','owner']::text[]) then raise exception 'Manager access required' using errcode='42501'; end if;
  if p_user_id is null or p_is_active is null or p_role is null or p_role not in ('cashier','manager','owner') then raise exception 'A valid staff member, status and role are required'; end if;
  if p_user_id=v_actor and not p_is_active then raise exception 'You cannot deactivate your own account'; end if;
  select display_name into v_actor_name from public.staff_profiles where user_id=v_actor and is_active;
  select exists(select 1 from public.staff_roles where user_id=v_actor and role='owner') into v_actor_is_owner;
  select p.display_name,p.is_active,r.role into v_target_name,v_old_active,v_old_role
  from public.staff_profiles p left join lateral (select role from public.staff_roles where user_id=p.user_id order by case role when 'owner' then 1 when 'manager' then 2 else 3 end limit 1) r on true
  where p.user_id=p_user_id for update of p;
  if v_target_name is null then raise exception 'Staff profile not found'; end if;
  if not v_actor_is_owner and ((v_old_role is not null and v_old_role <> 'cashier') or p_role <> 'cashier') then raise exception 'Managers may only assign or manage cashier accounts'; end if;
  if v_old_role='owner' and (not p_is_active or p_role<>'owner') then
    if (select count(*) from public.staff_profiles p join public.staff_roles r on r.user_id=p.user_id where p.is_active and r.role='owner') <= 1 then raise exception 'The last active owner cannot be deactivated or demoted'; end if;
  end if;
  update public.staff_profiles set is_active=p_is_active,updated_at=now() where user_id=p_user_id;
  delete from public.staff_roles where user_id=p_user_id;
  insert into public.staff_roles(user_id,role,assigned_by) values(p_user_id,p_role,v_actor);
  select jsonb_build_object('user_id',p_user_id,'display_name',v_target_name,'is_active',p_is_active,'role',p_role) into v_new;
  insert into public.pos_audit(action,detail,actor_id,actor_name) values('staff_access_updated',jsonb_build_object('before',jsonb_build_object('user_id',p_user_id,'display_name',v_target_name,'is_active',v_old_active,'role',v_old_role),'after',v_new),v_actor,v_actor_name);
  return v_new;
end; $function$;
revoke all on function private.manage_staff_member(uuid,boolean,text) from public,anon,authenticated;
grant execute on function private.manage_staff_member(uuid,boolean,text) to authenticated;
create or replace function public.manage_staff_member(p_user_id uuid,p_is_active boolean,p_role text)
returns jsonb language sql security invoker set search_path = '' as $function$ select private.manage_staff_member($1,$2,$3); $function$;
revoke all on function public.manage_staff_member(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.manage_staff_member(uuid,boolean,text) to authenticated;
