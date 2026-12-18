# TopCuz Pub Manager Dashboard — Baseline Audit

**Audit date:** 2026-12-18  
**Scope:** Read-only repository, Supabase schema, migration, RLS, Edge Function and dashboard-source review.  
**Status:** Baseline confirmed; no production changes made.

## 1. Confirmed project targets

- GitHub repository: `Kanyome/TopCuz-Pub` (canonical repository name returned by GitHub; previous project notes used `222020520/TopCuz-Pub`).
- Default branch: `main`.
- Supabase project: `patemxbffkquryeehpfx` (`TopCuz-Pub`), status `ACTIVE_HEALTHY`, PostgreSQL 17, region `eu-west-1`.
- Production hosting target: existing Cloudflare Workers static-assets application; the repository's Wrangler configuration names the Worker `topcuz-pub`.
- Existing manager route: root `dashboard.html`, which redirects to `/manager-app/dist/`.
- Existing cashier route: root `pos.html`; it remains outside the manager replacement boundary.

## 2. Current repository architecture

The repository is an assets-first static application with a separate React/Vite manager application under `manager-app/`.

- `manager-app/src/main.tsx` imports `LiveApp.tsx`; this is the live-data application entry.
- `manager-app/src/App.tsx` contains a demo dashboard with seeded transaction examples and session-only state. It must not become the production entry point.
- `manager-app/src/LiveApp.tsx` contains the authenticated manager/owner dashboard, current data reads, navigation groups, stock alerts, cash management, reports, staff, audit and settings views.
- `manager-app/src/backend.ts` contains shared backend helpers. Its `receiveInventory` helper calls `record_inventory_purchase`; this RPC was not verified in the live project and must not be used until its existence, signature, permissions and transactional behavior are confirmed.
- `dashboard.html` redirects to the built manager application under `manager-app/dist/`.
- `pos.html`, `login.html`, `auth.js`, `tenant-config.js`, `system-control.js` and root static assets are shared operational surfaces and must be preserved.
- `wrangler.jsonc` serves repository-root static assets. Production deployment is connected to pushes to `main`; therefore no dashboard feature branch is to be merged or deployed without release approval.
- Existing preview build workflow builds `manager-app` and commits generated `dist` assets to a selected feature branch. This workflow is a build step, not evidence of a live preview deployment.

## 3. Current UI baseline and requested design gap

The current live application already has purple/cyan aurora background effects, glass-style floating top navigation, grouped dropdown navigation, a light/dark toggle, notifications, profile controls, responsive/mobile navigation and the racing-car hero.

The requested complete Aurora Glass direction still requires a dedicated floating glass sidebar with expandable groups, animated collapse/expand, a persistent floating top bar, stronger active-page treatment and a consistent responsive sidebar/drawer experience. The existing horizontal grouped navigation should not be mistaken for completion of the requested sidebar design.

The complete visual replacement must keep the existing brand/racing visual assets unless a later approved design decision changes them.

## 4. Verified live Supabase objects

The live project contains 26 recorded migrations through `20261217113338_add_staff_login_throttle`.

Relevant public tables include:

- Staff and roles: `staff_profiles`, `staff_roles`.
- Menu and inventory: `menu_items` (including `track_stock`, `stock_qty`, `low_stock_threshold`, `image_path`).
- Sales and credit: `pos_sales`, `pos_credit`, `pos_credit_payments`.
- EFT: `pos_eft`.
- Cash: `pos_cash_drops`, `pos_cash_ups`.
- Audit and configuration: `pos_audit`, `system_settings`.
- Legacy/isolated objects: `pos_items`, `pos_expenses`, `pos_purchases`, `pos_suppliers`, `manual_cashiers`.

The current live project reported 57 menu items, 8 POS sales, 4 staff profiles, 4 staff-role rows, 14 audit rows, 1 cash drop, 1 system-settings row, and zero rows in the inspected credit, EFT, cash-up, purchase, expense and supplier tables at audit time. Counts are a point-in-time audit snapshot, not business targets.

Existing manager/owner role values are `manager` and `owner`; cashier is a separate role. The existing role guard and RLS policies must remain authoritative.

## 5. Data-access and feature boundaries

| Dashboard area | Verified source / current state | Implementation rule |
| --- | --- | --- |
| Overview | Aggregate verified sales, credit, stock and cash records | No seeded/demo figures; label unavailable measures |
| Sales | `pos_sales` | Read through authenticated manager/owner RLS |
| Inventory | `menu_items` and existing inventory RPC contract | Verify RPC source/signature before any write; no direct stock arithmetic in browser |
| Cash management | `pos_cash_drops`, `pos_cash_ups` and existing cash RPCs | Continue using approved transactional RPCs |
| Staff | `staff_profiles`, `staff_roles`, `staff-accounts` Edge Function | Keep role elevation and account operations server-enforced |
| Audit | `pos_audit` | Manager/owner-only visibility |
| Settings | `system_settings` | Retain existing protected, audited workflow |
| Purchases | Legacy `pos_purchases` and `pos_suppliers` have RLS enabled but no policies | Do not query or write from browser; requires a reviewed secure backend design |
| Expenses | Legacy `pos_expenses` has RLS enabled but no policies | Do not query or write from browser; requires a reviewed secure backend design |
| Financial reports | Verified sales and credit data only | Do not report net profit or cost of goods without verified cost/purchase/expense data |

The current live schema has five public tables with RLS enabled but no policies: `manual_cashiers`, `pos_expenses`, `pos_items`, `pos_purchases`, and `pos_suppliers`. These tables are default-deny for ordinary authenticated client access. They are not to be opened with broad policies as a shortcut.

## 6. Authentication and security observations

- `staff-login` Edge Function is active with JWT verification disabled because it is the username/password entry point; the function validates input, uses a server-side secret, checks active staff/role membership, calls the login-throttle RPC, and delegates password verification to Supabase Auth.
- `staff-accounts` Edge Function is active with JWT verification enabled and checks the authenticated manager/owner before account operations.
- The private `staff_login_throttle` table has RLS disabled according to the schema audit. However, the current privilege check found no direct SELECT/INSERT privileges for `anon` or `authenticated`; the table is used through the server-side login/throttle path. Keep this finding open for security review; do not blindly enable RLS without preserving the service-side RPC behavior.
- Supabase Security Advisor reports leaked-password protection disabled.
- Security Advisor reports the five public RLS-enabled/no-policy tables listed above. This is consistent with the intended default-deny boundary for legacy tables; any future use needs narrowly scoped manager/owner policies or a verified server-side function.
- Performance Advisor reports an unindexed `system_settings.updated_by` foreign key, unused indexes, and multiple permissive read policies on several management-visible tables. Treat these as separate optimisation work; do not drop indexes or rewrite policies as part of the UI replacement.

## 7. Existing backend functions verified by schema/documentation

The existing repository and live database identify protected operations including `create_pos_sale`, `manage_menu_item`, `manage_menu_inventory`, `manage_staff_member`, `record_cash_drop`, `record_cash_up`, `record_credit_payment`, and `topcuz_staff_login_throttle`.

Before the UI calls any function, verify its exact signature, grants, role checks, return shape and transactional side effects against the live database and committed migration source. Do not assume a function exists because a frontend helper references it.

## 8. Replacement and release plan

1. Keep this baseline audit and the existing safe-handoff work as the reference.
2. Build the Aurora Glass sidebar/navigation shell in the isolated `manager-app` application.
3. Preserve the shared Supabase client and manager/owner guard; keep the cashier POS route and code untouched.
4. Replace demo/seeded state with typed, empty/loading/error-safe live data views.
5. Implement verified sales, inventory, cash, staff, audit and settings workflows.
6. Keep Purchases and Expenses visibly marked as unavailable until a separate secure backend change is designed, tested and approved.
7. Add a development/preview path that does not deploy to the production Worker.
8. Test manager and cashier flows independently, including role denial and mobile layouts.
9. Prepare separate reviewable PRs for design, module integrations and release hardening.
10. Only promote the replacement after owner review and explicit production release approval.

## 9. Non-negotiable safety boundaries

- No production Supabase migrations, resets, schema changes, data edits, policy changes or Edge Function deployments during this baseline/design stage.
- No production Cloudflare deployment from a feature branch.
- No cashier POS changes.
- No deletion or overwrite of customer, sales, menu, staff or audit records.
- No service-role/secret key in browser code.
- No fabricated sales, stock, purchase, expense, profit or payment figures.
- Preserve rollback to the previous manager frontend until the replacement passes acceptance testing.
