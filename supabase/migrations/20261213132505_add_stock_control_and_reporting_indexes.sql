alter table public.menu_items
  add column if not exists track_stock boolean not null default false,
  add column if not exists stock_qty numeric(12,2) not null default 0,
  add column if not exists low_stock_threshold numeric(12,2) not null default 5;
do $$
begin
  if not exists (select 1 from pg_constraint where conname='menu_items_stock_qty_nonnegative') then
    alter table public.menu_items add constraint menu_items_stock_qty_nonnegative check (stock_qty >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname='menu_items_low_stock_nonnegative') then
    alter table public.menu_items add constraint menu_items_low_stock_nonnegative check (low_stock_threshold >= 0);
  end if;
end $$;
create or replace function private.manage_menu_inventory(p_item_id integer,p_track_stock boolean,p_stock_qty numeric,p_low_stock_threshold numeric,p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v_actor uuid := (select auth.uid()); v_actor_name text; v_before jsonb; v_after jsonb;
begin
  if v_actor is null or not private.has_staff_role(array['manager','owner']::text[]) then raise exception 'Only managers and owners can manage inventory' using errcode='42501'; end if;
  if p_item_id is null or p_track_stock is null or p_stock_qty is null or p_low_stock_threshold is null or p_stock_qty < 0 or p_low_stock_threshold < 0 or p_stock_qty > 1000000 or p_low_stock_threshold > 1000000 then raise exception 'Enter valid non-negative stock values'; end if;
  if length(coalesce(p_reason,'')) > 240 then raise exception 'Reason must be 240 characters or fewer'; end if;
  select display_name into v_actor_name from public.staff_profiles where user_id=v_actor and is_active=true;
  select jsonb_build_object('id',id,'name',name,'track_stock',track_stock,'stock_qty',stock_qty,'low_stock_threshold',low_stock_threshold) into v_before from public.menu_items where id=p_item_id for update;
  if v_before is null then raise exception 'Menu item not found'; end if;
  update public.menu_items set track_stock=p_track_stock,stock_qty=round(p_stock_qty,2),low_stock_threshold=round(p_low_stock_threshold,2),updated_at=now() where id=p_item_id;
  select jsonb_build_object('id',id,'name',name,'track_stock',track_stock,'stock_qty',stock_qty,'low_stock_threshold',low_stock_threshold) into v_after from public.menu_items where id=p_item_id;
  insert into public.pos_audit(action,detail,actor_id,actor_name) values('inventory_updated',jsonb_build_object('before',v_before,'after',v_after,'reason',nullif(trim(coalesce(p_reason,'')),'')),v_actor,v_actor_name);
  return v_after;
end; $function$;
revoke all on function private.manage_menu_inventory(integer,boolean,numeric,numeric,text) from public,anon,authenticated;
grant execute on function private.manage_menu_inventory(integer,boolean,numeric,numeric,text) to authenticated;
create or replace function public.manage_menu_inventory(p_item_id integer,p_track_stock boolean,p_stock_qty numeric,p_low_stock_threshold numeric,p_reason text default null)
returns jsonb language sql security invoker set search_path = '' as $function$ select private.manage_menu_inventory($1,$2,$3,$4,$5); $function$;
revoke all on function public.manage_menu_inventory(integer,boolean,numeric,numeric,text) from public,anon,authenticated;
grant execute on function public.manage_menu_inventory(integer,boolean,numeric,numeric,text) to authenticated;
create or replace function private.deduct_menu_stock_on_sale()
returns trigger language plpgsql security definer set search_path = '' as $function$
declare v_item record; v_stock numeric(12,2);
begin
  for v_item in select (e.value->>'id')::integer as item_id,sum((e.value->>'q')::integer)::integer as qty from jsonb_array_elements(new.items) e group by (e.value->>'id')::integer order by (e.value->>'id')::integer loop
    select stock_qty into v_stock from public.menu_items where id=v_item.item_id for update;
    if not found then raise exception 'Menu item % no longer exists',v_item.item_id; end if;
    if (select track_stock from public.menu_items where id=v_item.item_id) then
      if v_stock < v_item.qty then raise exception 'Insufficient stock for menu item %. Available: %, requested: %',v_item.item_id,v_stock,v_item.qty; end if;
      update public.menu_items set stock_qty=stock_qty-v_item.qty,updated_at=now() where id=v_item.item_id;
    end if;
  end loop;
  return new;
end; $function$;
revoke all on function private.deduct_menu_stock_on_sale() from public,anon,authenticated;
drop trigger if exists trg_deduct_menu_stock_on_sale on public.pos_sales;
create trigger trg_deduct_menu_stock_on_sale before insert on public.pos_sales for each row execute function private.deduct_menu_stock_on_sale();
create index if not exists pos_sales_created_at_idx on public.pos_sales(created_at desc);
create index if not exists pos_sales_method_created_at_idx on public.pos_sales(method,created_at desc);
create index if not exists pos_credit_customer_created_idx on public.pos_credit(customer,created_at);
create index if not exists pos_credit_payments_created_idx on public.pos_credit_payments(created_at desc);
create index if not exists pos_eft_created_idx on public.pos_eft(created_at desc);
create index if not exists pos_cash_drops_created_idx on public.pos_cash_drops(created_at desc);
create index if not exists pos_cash_ups_created_idx on public.pos_cash_ups(created_at desc);
create index if not exists pos_audit_created_idx on public.pos_audit(created_at desc);
