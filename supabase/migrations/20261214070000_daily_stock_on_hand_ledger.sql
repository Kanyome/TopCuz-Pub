-- Daily stock-on-hand ledger. Existing menu_items.stock_qty remains the live POS balance.
create table if not exists public.inventory_daily_stock (
  item_id integer not null references public.menu_items(id) on delete restrict,
  business_date date not null,
  opening_qty numeric(12,2) not null default 0 check (opening_qty >= 0),
  purchases_qty numeric(12,2) not null default 0 check (purchases_qty >= 0),
  sold_qty numeric(12,2) not null default 0 check (sold_qty >= 0),
  adjustment_qty numeric(12,2) not null default 0,
  closing_qty numeric(12,2) not null default 0 check (closing_qty >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (item_id, business_date)
);
create table if not exists public.inventory_stock_movements (
  id uuid primary key default gen_random_uuid(),
  item_id integer not null references public.menu_items(id) on delete restrict,
  business_date date not null,
  movement_type text not null check (movement_type in ('purchase','adjustment')),
  quantity numeric(12,2) not null check (quantity <> 0),
  reference text,
  notes text,
  actor_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists inventory_daily_stock_date_idx on public.inventory_daily_stock(business_date desc);
create index if not exists inventory_stock_movements_item_date_idx on public.inventory_stock_movements(item_id,business_date desc);

alter table public.inventory_daily_stock enable row level security;
alter table public.inventory_stock_movements enable row level security;
revoke all on public.inventory_daily_stock, public.inventory_stock_movements from anon, authenticated;
grant select on public.inventory_daily_stock, public.inventory_stock_movements to authenticated;
drop policy if exists "managers read daily stock" on public.inventory_daily_stock;
create policy "managers read daily stock" on public.inventory_daily_stock
 for select to authenticated using (private.has_staff_role(array['manager','owner']::text[]));
drop policy if exists "managers read stock movements" on public.inventory_stock_movements;
create policy "managers read stock movements" on public.inventory_stock_movements
 for select to authenticated using (private.has_staff_role(array['manager','owner']::text[]));

create or replace function private.ensure_inventory_day(p_item_id integer, p_day date, p_exclude_sale_id uuid default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_stock numeric(12,2); v_opening numeric(12,2); v_sold_before numeric(12,2);
begin
  select stock_qty into v_stock from public.menu_items where id=p_item_id for update;
  if not found then raise exception 'Menu item not found'; end if;
  select coalesce(sum((line->>'q')::numeric),0) into v_sold_before
  from public.pos_sales s cross join lateral jsonb_array_elements(s.items) line
  where (s.created_at at time zone 'Africa/Windhoek')::date=p_day
    and (line->>'id')::integer=p_item_id
    and (p_exclude_sale_id is null or s.id<>p_exclude_sale_id);
  select closing_qty into v_opening from public.inventory_daily_stock
   where item_id=p_item_id and business_date=p_day-1;
  if v_opening is null then v_opening := v_stock + coalesce(v_sold_before,0); end if;
  insert into public.inventory_daily_stock(item_id,business_date,opening_qty,sold_qty,closing_qty)
  values(p_item_id,p_day,v_opening,coalesce(v_sold_before,0),v_stock)
  on conflict(item_id,business_date) do nothing;
end;
$$;

create or replace function private.record_inventory_purchase(
 p_item_id integer, p_quantity numeric, p_reference text default null, p_notes text default null
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_actor uuid := auth.uid(); v_day date := (now() at time zone 'Africa/Windhoek')::date;
 v_name text; v_stock numeric(12,2); v_actor_name text; v_result jsonb;
begin
 if v_actor is null or not private.has_staff_role(array['manager','owner']::text[]) then
  raise exception 'Only managers and owners can record stock purchases' using errcode='42501';
 end if;
 if p_item_id is null or p_quantity is null or p_quantity <= 0 or p_quantity > 1000000 then
  raise exception 'Purchase quantity must be greater than zero and within the allowed limit';
 end if;
 if length(coalesce(p_reference,''))>120 or length(coalesce(p_notes,''))>500 then
  raise exception 'Reference or notes are too long';
 end if;
 perform private.ensure_inventory_day(p_item_id,v_day);
 select name,stock_qty into v_name,v_stock from public.menu_items where id=p_item_id for update;
 select display_name into v_actor_name from public.staff_profiles where user_id=v_actor and is_active=true;
 update public.menu_items set track_stock=true,stock_qty=stock_qty+p_quantity,updated_at=now() where id=p_item_id returning stock_qty into v_stock;
 update public.inventory_daily_stock set purchases_qty=purchases_qty+p_quantity,
  closing_qty=closing_qty+p_quantity,updated_at=now() where item_id=p_item_id and business_date=v_day;
 insert into public.inventory_stock_movements(item_id,business_date,movement_type,quantity,reference,notes,actor_id)
 values(p_item_id,v_day,'purchase',p_quantity,nullif(trim(coalesce(p_reference,'')),''),nullif(trim(coalesce(p_notes,'')),''),v_actor);
 insert into public.pos_audit(action,detail,actor_id,actor_name)
 values('inventory_purchase_recorded',jsonb_build_object('item_id',p_item_id,'item_name',v_name,'quantity',p_quantity,'stock_after',v_stock,'reference',p_reference),v_actor,v_actor_name);
 select jsonb_build_object('item_id',p_item_id,'item_name',v_name,'stock_qty',v_stock,'business_date',v_day) into v_result;
 return v_result;
end;
$$;

create or replace function private.deduct_menu_stock_on_sale()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_item record; v_stock numeric(12,2); v_track boolean;
 v_day date := (new.created_at at time zone 'Africa/Windhoek')::date;
begin
 for v_item in
  select (e.value->>'id')::integer item_id,sum((e.value->>'q')::integer)::numeric qty
  from jsonb_array_elements(new.items) e group by (e.value->>'id')::integer order by (e.value->>'id')::integer
 loop
  select stock_qty,track_stock into v_stock,v_track from public.menu_items where id=v_item.item_id for update;
  if not found then raise exception 'Menu item % no longer exists',v_item.item_id; end if;
  if v_track then
   perform private.ensure_inventory_day(v_item.item_id,v_day,new.id);
   if v_stock < v_item.qty then raise exception 'Insufficient stock for menu item %. Available: %, requested: %',v_item.item_id,v_stock,v_item.qty; end if;
   update public.menu_items set stock_qty=stock_qty-v_item.qty,updated_at=now()
    where id=v_item.item_id returning stock_qty into v_stock;
   update public.inventory_daily_stock set sold_qty=sold_qty+v_item.qty,
    closing_qty=v_stock,updated_at=now() where item_id=v_item.item_id and business_date=v_day;
  end if;
 end loop;
 return new;
end;
$$;

create or replace function private.manage_menu_inventory(
 p_item_id integer,p_track_stock boolean,p_stock_qty numeric,p_low_stock_threshold numeric,p_reason text default null
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_actor uuid := auth.uid(); v_day date := (now() at time zone 'Africa/Windhoek')::date;
 v_actor_name text; v_before jsonb; v_after jsonb; v_old numeric(12,2); v_delta numeric(12,2);
begin
 if v_actor is null or not private.has_staff_role(array['manager','owner']::text[]) then
  raise exception 'Only managers and owners can manage inventory' using errcode='42501';
 end if;
 if p_item_id is null or p_track_stock is null or p_stock_qty is null or p_low_stock_threshold is null
  or p_stock_qty<0 or p_low_stock_threshold<0 or p_stock_qty>1000000 or p_low_stock_threshold>1000000 then
  raise exception 'Enter valid non-negative stock values';
 end if;
 if length(coalesce(p_reason,''))>240 then raise exception 'Reason must be 240 characters or fewer'; end if;
 select display_name into v_actor_name from public.staff_profiles where user_id=v_actor and is_active=true;
 select stock_qty into v_old from public.menu_items where id=p_item_id for update;
 if not found then raise exception 'Menu item not found'; end if;
 if p_track_stock then perform private.ensure_inventory_day(p_item_id,v_day); end if;
 select jsonb_build_object('id',id,'name',name,'track_stock',track_stock,'stock_qty',stock_qty,'low_stock_threshold',low_stock_threshold)
 into v_before from public.menu_items where id=p_item_id;
 v_delta := p_stock_qty-v_old;
 update public.menu_items set track_stock=p_track_stock,stock_qty=round(p_stock_qty,2),
  low_stock_threshold=round(p_low_stock_threshold,2),updated_at=now() where id=p_item_id;
 if p_track_stock and v_delta<>0 then
  update public.inventory_daily_stock set adjustment_qty=adjustment_qty+v_delta,
   closing_qty=closing_qty+v_delta,updated_at=now() where item_id=p_item_id and business_date=v_day;
  insert into public.inventory_stock_movements(item_id,business_date,movement_type,quantity,notes,actor_id)
  values(p_item_id,v_day,'adjustment',v_delta,nullif(trim(coalesce(p_reason,'')),''),v_actor);
 end if;
 select jsonb_build_object('id',id,'name',name,'track_stock',track_stock,'stock_qty',stock_qty,'low_stock_threshold',low_stock_threshold)
 into v_after from public.menu_items where id=p_item_id;
 insert into public.pos_audit(action,detail,actor_id,actor_name)
 values('inventory_updated',jsonb_build_object('before',v_before,'after',v_after,'reason',nullif(trim(coalesce(p_reason,'')),'')),v_actor,v_actor_name);
 return v_after;
end;
$$;

create or replace function public.record_inventory_purchase(p_item_id integer,p_quantity numeric,p_reference text default null,p_notes text default null)
returns jsonb language sql set search_path = '' as $$
 select private.record_inventory_purchase($1,$2,$3,$4);
$$;
revoke all on function private.ensure_inventory_day(integer,date,uuid) from public,anon,authenticated;
revoke all on function private.record_inventory_purchase(integer,numeric,text,text) from public,anon;
grant execute on function private.record_inventory_purchase(integer,numeric,text,text) to authenticated;
revoke all on function public.record_inventory_purchase(integer,numeric,text,text) from public,anon;
grant execute on function public.record_inventory_purchase(integer,numeric,text,text) to authenticated;

create or replace function private.snapshot_inventory_day()
returns integer language plpgsql security definer set search_path = ''
as $snapshot$
declare v_day date := (now() at time zone 'Africa/Windhoek')::date; v_item record; v_count integer := 0;
begin
 if auth.uid() is null or not private.has_staff_role(array['manager','owner']::text[]) then
  raise exception 'Only managers and owners can create daily stock snapshots' using errcode='42501';
 end if;
 for v_item in select id from public.menu_items where track_stock=true order by id loop
  perform private.ensure_inventory_day(v_item.id,v_day);
  v_count := v_count + 1;
 end loop;
 return v_count;
end;
$snapshot$;
create or replace function public.snapshot_inventory_day()
returns integer language sql set search_path = '' as $snapshot$
 select private.snapshot_inventory_day();
$snapshot$;
revoke all on function private.snapshot_inventory_day() from public,anon;
grant execute on function private.snapshot_inventory_day() to authenticated;
revoke all on function public.snapshot_inventory_day() from public,anon;
grant execute on function public.snapshot_inventory_day() to authenticated;

