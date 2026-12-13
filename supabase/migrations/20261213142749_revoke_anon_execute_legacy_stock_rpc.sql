-- Remove anonymous execution of the legacy SECURITY DEFINER stock RPC.
-- The active POS stock workflow uses private.deduct_menu_stock_on_sale().
revoke execute on function public.decrement_stock(bigint, integer)
  from public, anon;

comment on function public.decrement_stock(bigint, integer) is
  'Legacy stock RPC. Anonymous/public execution is disabled; current POS stock deduction is handled transactionally by private.deduct_menu_stock_on_sale().';
