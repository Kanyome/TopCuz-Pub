# Complete Manager Dashboard Replacement

## Objective

Replace the manager-facing application with the complete dashboard in the repository's `topcuz-pub-dashboard.zip`. This is a frontend application swap, not a visual upgrade of the existing `dashboard.html`.

The ZIP remains unchanged. The replacement must retain its full dark/navy-and-gold visual design, all ten navigation sections, and the racing-car banner/animation.

## Verified source

- ZIP: `topcuz-pub-dashboard.zip`
- Editable source: `source/src/App.tsx`, `source/src/index.css`, `source/src/main.tsx`
- Built demo: `site/`
- Racing artwork: `source/public/topcuz-chase.webp` and `site/topcuz-chase.webp`

The source is currently a demo: `App.tsx` seeds example transactions, keeps new entries in React component state, shows a DEMO MODE indicator, and describes entries as session-only. It has no Supabase client or persistence. These demo data and demo-only controls must be replaced, not carried into production.

## Replacement boundary

- Manager/owner login continues to route to `dashboard.html`.
- Cashier login continues to route to `pos.html`.
- Keep the existing login flow, `auth.js`, tenant configuration, cashier POS, shared Supabase project, and Cloudflare Worker.
- Replace the complete manager page at `dashboard.html` with the new React application entry point after the new app is built and verified.
- Do not embed the new design inside the old dashboard or keep the old manager navigation/layout underneath it.

## Existing live backend contract (read-only audit)

The connected TopCuz Pub Supabase project is `patemxbffkquryeehpfx`. The live project reports ACTIVE_HEALTHY. The current public schema includes:

- Staff and authorization: `staff_profiles`, `staff_roles`
- Menu and stock: `menu_items` (including `track_stock`, `stock_qty`, `low_stock_threshold`, `image_path`)
- Sales and customer credit: `pos_sales`, `pos_credit`, `pos_credit_payments`
- EFT: `pos_eft`
- Cash: `pos_cash_drops`, `pos_cash_ups`
- Audit: `pos_audit`
- Settings: `system_settings`
- Legacy/isolated tables: `pos_items`, `pos_expenses`, `pos_purchases`, `pos_suppliers`

All inspected public tables have RLS enabled. Existing manager/owner access policies and RPCs are present for the operational tables. Existing relevant RPCs include `manage_menu_inventory`, `manage_menu_item`, `manage_staff_member`, `record_cash_drop`, `record_cash_up`, `record_credit_payment`, and `create_pos_sale`.

Important: `pos_expenses`, `pos_purchases`, `pos_suppliers`, and `pos_items` are legacy/isolated tables. The current live project has no public manager policies for them and the repository's security audit records that direct API privileges were revoked. The new dashboard must not query or write these tables directly. Purchases and Expenses remain blocked pending a reviewed secure backend design (manager-checked RPC or Edge Function) and a separate approved database change.

## Section-to-backend integration map

| New dashboard section | Intended source / behavior | Guardrail |
| --- | --- | --- |
| Overview | Aggregate actual sales, purchase/expense data only when securely available, cash and stock indicators | No seeded or fabricated business figures |
| Sales | `pos_sales`, with payment method, date and cashier filters | Respect manager/owner RLS |
| Purchases | Supplier and purchase workflows | Block direct legacy-table access; secure backend work required |
| Expenses | Expense recording and reporting | Block direct legacy-table access; secure backend work required |
| Financial Reports | Derived summaries from authorized records | Clearly label unavailable measures; never infer profit without cost data |
| Cash Management | `pos_cash_drops`, `pos_cash_ups`; use existing cash RPCs | Do not bypass RPC validation |
| Inventory | `menu_items` stock fields and `manage_menu_inventory` | Use the existing manager RPC; preserve stock transaction rules |
| Staff & Roles | `staff_profiles`, `staff_roles`, staff-account Edge Function and `manage_staff_member` | Server-side role enforcement; owner-only role elevation remains protected |
| Audit Trail | `pos_audit` | Manager/owner-only read access |
| Settings | `system_settings` | Use existing RLS and audit-aware write paths |

## Build and route strategy

The current Worker serves repository-root static assets and has no frontend build step. The replacement may introduce a Vite build, but its output must be isolated from the cashier and authentication pages. The production static asset root must continue to serve `login.html`, `pos.html`, `auth.js`, tenant configuration, and other existing POS assets.

The new build must provide the manager entry at the existing `/dashboard.html` route and load its compiled bundles from a dedicated asset directory. Do not change the production Worker configuration until a branch build and preview prove that both manager and cashier routes work.

## Phased implementation

1. Import the exact ZIP source and artwork into a dedicated manager-app source directory; preserve the ZIP unchanged.
2. Establish a reproducible frontend build with isolated output; keep the existing static POS assets available.
3. Replace demo state and seed data with a typed data-access layer that uses the existing authenticated Supabase session and the current manager/owner guard.
4. Implement each section against the verified backend contract. Keep Purchases and Expenses visibly unavailable until their secure backend work is reviewed and approved.
5. Test the manager and cashier routes, role enforcement, empty/error/loading states, persistence, responsive layouts, and the racing animation.
6. Replace the manager route on this feature branch, run CI, and prepare a reviewable PR plus Cloudflare preview. Production deployment happens only after explicit review/merge approval.

## Safety constraints

- No production Supabase migrations, schema changes, data edits, resets, or policy changes in this replacement phase.
- No production Cloudflare deployment from this branch.
- No changes to cashier POS behavior or existing business records.
- Never expose service-role/secret keys in browser code.
- Do not remove the old manager code until the replacement has passed acceptance testing; keep the old version recoverable through Git history.
