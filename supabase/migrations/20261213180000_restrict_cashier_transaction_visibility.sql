-- Cashiers may read only their own POS transactions. Managers and owners retain full reporting access.
-- All writes remain inside the authenticated, role-checked transaction RPCs.

drop policy if exists "staff read sales" on public.pos_sales;
create policy "staff read sales"
on public.pos_sales
for select
to authenticated
using (
  private.has_staff_role(array['manager','owner']::text[])
  or (
    created_by = (select auth.uid())
    and private.has_staff_role(array['cashier']::text[])
  )
);

drop policy if exists "staff read credits" on public.pos_credit;
create policy "staff read credits"
on public.pos_credit
for select
to authenticated
using (
  private.has_staff_role(array['manager','owner']::text[])
  or (
    created_by = (select auth.uid())
    and private.has_staff_role(array['cashier']::text[])
  )
);

drop policy if exists "staff read credit payments" on public.pos_credit_payments;
create policy "staff read credit payments"
on public.pos_credit_payments
for select
to authenticated
using (
  private.has_staff_role(array['manager','owner']::text[])
  or (
    created_by = (select auth.uid())
    and private.has_staff_role(array['cashier']::text[])
  )
);

drop policy if exists "staff read eft records" on public.pos_eft;
create policy "staff read eft records"
on public.pos_eft
for select
to authenticated
using (
  private.has_staff_role(array['manager','owner']::text[])
  or (
    created_by = (select auth.uid())
    and private.has_staff_role(array['cashier']::text[])
  )
);

drop policy if exists "staff read cash ups" on public.pos_cash_ups;
create policy "staff read cash ups"
on public.pos_cash_ups
for select
to authenticated
using (
  private.has_staff_role(array['manager','owner']::text[])
  or (
    created_by = (select auth.uid())
    and private.has_staff_role(array['cashier']::text[])
  )
);

-- Cash drops are approved and created by management; keep the records management-only.
drop policy if exists "staff read cash drops" on public.pos_cash_drops;
create policy "managers read cash drops"
on public.pos_cash_drops
for select
to authenticated
using (private.has_staff_role(array['manager','owner']::text[]));
