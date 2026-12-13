-- Lock legacy operational tables out of direct API access.
-- The active POS application uses menu_items, pos_sales and staff tables.
-- These legacy tables are retained without deleting their data; future
-- purchasing/expense workflows should use audited manager-only RPCs.
drop policy if exists "add expenses" on public.pos_expenses;
drop policy if exists "read expenses" on public.pos_expenses;
drop policy if exists "add purchases" on public.pos_purchases;
drop policy if exists "read purchases" on public.pos_purchases;
drop policy if exists "update purchases" on public.pos_purchases;
drop policy if exists "add suppliers" on public.pos_suppliers;
drop policy if exists "read suppliers" on public.pos_suppliers;

revoke all privileges on table
  public.pos_expenses,
  public.pos_purchases,
  public.pos_suppliers,
  public.pos_items
from public, anon, authenticated;

comment on table public.pos_expenses is
  'Legacy table retained for data preservation; direct API access revoked. Use audited manager-only RPCs for future expense workflows.';
comment on table public.pos_purchases is
  'Legacy table retained for data preservation; direct API access revoked. Use audited manager-only RPCs for future purchasing workflows.';
comment on table public.pos_suppliers is
  'Legacy table retained for data preservation; direct API access revoked. Use audited manager-only RPCs for future supplier workflows.';
comment on table public.pos_items is
  'Legacy inventory table retained for data preservation; current POS inventory source is public.menu_items.';
