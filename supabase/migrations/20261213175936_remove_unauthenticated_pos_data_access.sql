-- Remove legacy anonymous access to retained operational tables.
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
from anon;
