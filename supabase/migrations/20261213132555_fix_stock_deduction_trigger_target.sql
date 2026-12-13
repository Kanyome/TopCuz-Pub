create or replace function private.deduct_menu_stock_on_sale()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare v_item record; v_stock numeric(12,2); v_track boolean;
begin
  for v_item in
    select (e.value->>'id')::integer as item_id,sum((e.value->>'q')::integer)::integer as qty
    from jsonb_array_elements(new.items) e group by (e.value->>'id')::integer order by (e.value->>'id')::integer
  loop
    select stock_qty,track_stock into v_stock,v_track from public.menu_items where id=v_item.item_id for update;
    if not found then raise exception 'Menu item % no longer exists',v_item.item_id; end if;
    if v_track then
      if v_stock < v_item.qty then raise exception 'Insufficient stock for menu item %. Available: %, requested: %',v_item.item_id,v_stock,v_item.qty; end if;
      update public.menu_items set stock_qty=stock_qty-v_item.qty,updated_at=now() where id=v_item.item_id;
    end if;
  end loop;
  return new;
end; $function$;
