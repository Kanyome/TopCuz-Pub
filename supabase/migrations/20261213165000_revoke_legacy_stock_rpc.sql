-- Close the legacy stock RPC to every API role.
-- The current POS stock workflow deducts inventory from public.menu_items
-- inside private.deduct_menu_stock_on_sale(). This legacy RPC targets
-- public.pos_items and must not be callable by unauthenticated clients.
revoke all on function public.decrement_stock(bigint, integer)
  from public, anon, authenticated;

comment on function public.decrement_stock(bigint, integer) is
  'Legacy compatibility function; execution is intentionally disabled. Current stock deduction is handled transactionally by private.deduct_menu_stock_on_sale().';
