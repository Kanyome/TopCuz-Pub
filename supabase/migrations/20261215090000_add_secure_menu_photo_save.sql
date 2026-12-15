-- Save only the photo path through a narrowly scoped manager/owner RPC.
-- No general UPDATE policy is added to public.menu_items.
create or replace function public.save_menu_item_photo(p_item_id integer, p_path text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := (select auth.uid());
  v_item_name text;
  v_actor_name text;
  v_old_path text;
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;
  if not private.has_staff_role(array['manager','owner']::text[]) then
    raise exception 'Only managers and owners can save menu photos';
  end if;
  if p_item_id is null or p_path is null
     or p_path !~ ('^items/' || p_item_id::text || '/[A-Za-z0-9._-]+$') then
    raise exception 'Invalid menu photo path';
  end if;
  if not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'menu-photos' and o.name = p_path
  ) then
    raise exception 'Uploaded photo was not found in menu-photos storage';
  end if;

  select name, image_path into v_item_name, v_old_path
  from public.menu_items where id = p_item_id for update;
  if not found then
    raise exception 'Menu item not found';
  end if;

  select display_name into v_actor_name
  from public.staff_profiles
  where user_id = v_actor and is_active = true;

  update public.menu_items
  set image_path = p_path, updated_at = now()
  where id = p_item_id;

  insert into public.pos_audit(action, detail, actor_id, actor_name)
  values (
    'menu_item_photo_saved',
    jsonb_build_object('item_id', p_item_id, 'item_name', v_item_name,
                       'old_image_path', v_old_path, 'image_path', p_path),
    v_actor, v_actor_name
  );

  return jsonb_build_object('item_id', p_item_id, 'item_name', v_item_name, 'image_path', p_path);
end;
$function$;

revoke all on function public.save_menu_item_photo(integer, text) from public;
revoke all on function public.save_menu_item_photo(integer, text) from anon;
grant execute on function public.save_menu_item_photo(integer, text) to authenticated;
