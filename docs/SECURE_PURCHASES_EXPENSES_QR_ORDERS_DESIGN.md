# TopCuz Pub — Secure Purchases, Expenses and QR Orders Design

**Prepared:** 2026-12-18  
**Purpose:** Define the missing backend contracts required to complete manager purchases, expenses and QR order management.  
**Status:** Design only. No database, Auth, Edge Function, cashier POS or production changes have been made.

## 1. Verified current state

### Existing purchase, supplier and expense records

The live Supabase project contains these legacy tables:

- `pos_purchases`: `id`, `supplier_id`, `purchase_date`, `description`, `amount`, `paid`, `created_at`.
- `pos_suppliers`: `id`, `name`, `phone`, `email`, `created_at`.
- `pos_expenses`: `id`, `expense_date`, `category`, `description`, `amount`, `created_at`.
- `pos_items`: a separate legacy catalogue with `cost_price`, `stock_qty` and `low_stock_level`.

The live POS catalogue is `menu_items`; it is not the same table as legacy `pos_items`.

At audit time, the inspected purchase, supplier and expense tables contained no records. The three tables have RLS enabled but no policies, so ordinary authenticated browser reads/writes are default-denied. This must not be bypassed with broad policies.

### Current customer QR menu

- `customer-menu.html` is explicitly a menu preview.
- It states that it does not submit orders or charge customers.
- No public `orders` table or similarly named order table exists in the current public schema.
- The `supabase_realtime` publication currently contains no public tables.

Therefore, there is no verified live QR order queue yet.

## 2. Purchases and stock receiving

### Recommended design

Reuse the existing `pos_purchases` and `pos_suppliers` tables rather than creating duplicate header/supplier tables. Add a purchase-line table because the current purchase header only stores one description and total amount and cannot reliably identify which menu items were received.

Proposed new table:

**`pos_purchase_items`**
- `id`
- `purchase_id` → `pos_purchases.id`
- `menu_item_id` → `menu_items.id`
- `quantity`
- `unit_cost`
- `line_total`
- `created_at`

Proposed safe additions to the existing purchase header, subject to migration review:
- `created_by` (authenticated staff UUID)
- `status` (for example received/voided)
- Optional supplier invoice/reference field.

### Transactional receiving operation

A manager/owner-only `record_manager_purchase` RPC should:

1. Verify the authenticated staff profile is active and has manager/owner role.
2. Validate supplier, date, item IDs, quantities and unit costs.
3. Derive purchase totals on the server; never trust a browser-supplied total.
4. Insert the purchase header and item lines in one transaction.
5. Lock affected `menu_items` rows and increase stock only for items configured for stock tracking.
6. Record before/after stock values and purchase details in `pos_audit`.
7. Return the committed purchase number and stock result.

A failed step must roll back the complete purchase; it must not leave a purchase header without item lines or stock movement.

### Supplier operations

Provide manager/owner-only server functions for supplier list, create and update. Keep `pos_suppliers` default-deny to direct browser access. Audit supplier changes without exposing unnecessary contact information to cashiers.

## 3. Expenses

Reuse `pos_expenses` and add an authenticated `created_by` field after the migration baseline is restored.

Proposed server functions:

- `list_manager_expenses`: manager/owner-only read.
- `record_manager_expense`: validates category, date, positive amount and description; derives actor identity from `auth.uid()`; inserts expense and audit record atomically.
- `update_manager_expense` or a reversal workflow: only if corrections are required; preserve the original event and audit the correction rather than silently overwriting history.

Keep the table default-deny for direct browser writes. Never calculate net profit until expense and purchase costs are complete and reconciled.

## 4. QR customer orders

### Proposed order data model

Create dedicated order records; do not insert unpaid customer QR orders into `pos_sales`. A sale should be created only through the existing POS sale workflow after payment is completed.

Proposed tables:

**`customer_orders`**
- UUID order ID and human-readable order number.
- Customer display name and optional contact.
- Source: QR or counter.
- Status: pending, awaiting manager approval, accepted, preparing, ready, collected or cancelled.
- Payment status: unpaid/paid.
- Payment method and cashier reference only after counter payment.
- Subtotal, discount and total calculated server-side.
- Created/updated timestamps and actor references.

**`customer_order_items`**
- Order ID.
- Menu item ID.
- Item name and unit-price snapshot.
- Quantity and line total.
- Availability/approval flag.

### QR submission workflow

1. Customer scans the QR menu and adds available menu items.
2. A public Edge Function validates the request, applies rate limits and reads current active menu prices from Supabase.
3. The server recalculates totals and stores the order with an order number; the browser cannot set authoritative prices or payment status.
4. Payment remains at the counter for the initial release.
5. Customer receives an on-screen confirmation and order number.
6. If a requested item is out of stock, the order is flagged for manager approval rather than silently accepting unavailable stock.
7. Manager can approve or reject the unavailable item request.
8. Bartender/cashier progresses the order through preparation and collection.
9. A completed counter payment creates the corresponding POS sale through the existing protected sale function, with a durable order-to-sale link.

### Access boundaries

- Anonymous customers may submit orders only through the validated Edge Function; they do not receive direct table insert/update access.
- Managers/owners may view and approve orders through protected server functions.
- Cashiers/bartenders receive only the operational order actions needed for fulfilment.
- Customers may retrieve only their own order using a scoped, unguessable receipt token or authenticated customer account.
- No public read policy may expose other customers' orders.

### Realtime

After order tables and policies are tested, enable only the required order tables in `supabase_realtime`. Until then, the manager dashboard's 30-second authenticated polling is the fallback. Do not claim push-based realtime before publication and subscription tests pass.

## 5. Security and audit requirements

Every write operation must:
- Derive actor identity from the authenticated session.
- Enforce active manager/owner role on the server.
- Validate all amounts, IDs, quantities and status transitions.
- Use a fixed empty search path for privileged SQL functions.
- Run stock and financial mutations transactionally.
- Record a `pos_audit` event with actor, action, before/after values and reason.
- Reject direct anonymous table writes.
- Preserve order, purchase, expense and sale history; corrections should be audited.

## 6. Migration and release blockers

The repository's migration folder is not yet a complete reproducible baseline for the live project. The live project has 26 recorded migrations, while the repository currently contains only a subset of the migration history.

Consequently:
- Do not apply these proposed changes to production.
- Do not reset or repair migration history as part of this feature.
- First restore and verify the complete migration baseline.
- Then create a development database branch or isolated test project after the owner approves any additional compute cost.
- Apply and test forward-only migrations there.
- Test RLS, manager/cashier/anonymous access, rollback behavior, stock reconciliation, order lifecycle and audit records.
- Only then prepare a separate production migration approval.

## 7. Acceptance criteria

### Purchases
- Supplier and purchase history visible to managers.
- Purchase line totals are server-calculated.
- Stock updates match received quantities exactly.
- Duplicate submissions are idempotent or safely rejected.
- Purchase and stock audit records are complete.

### Expenses
- Only authorised managers can record and review expenses.
- Amount/date/category validation works.
- Expense records and audit entries are atomic.
- Financial reports reconcile to saved expense records.

### QR orders
- Customer menu submits a real order and displays a receipt number.
- Unpaid QR orders do not appear as completed sales.
- Manager approval is required for unavailable items.
- Bartender/cashier status updates are protected.
- Counter payment creates one linked POS sale, not duplicates.
- Customers cannot view other customers' orders.

## 8. Non-negotiable preservation rules

No production migration, table/policy modification, Edge Function deployment, customer order write, cashier POS replacement or Cloudflare production deployment is part of this design document. The existing menu, staff, sales, customer and audit records remain untouched.
