# TopCuz Pub — Point of Sale & Management

A mobile-friendly static web application backed by Supabase. The site has no build step and is prepared for Cloudflare Pages.

## Application pages
- `index.html` — branded splash page.
- `login.html` — Supabase Auth sign-in. Staff self-registration is intentionally disabled until launch.
- `pos.html` — cashier POS: menu search/categories, stock-aware cart, discounts, cash/EFT/card/credit sale, private EFT receipt uploads, printable receipts with VAT/discount/change, credit repayments and cash-up.
- `dashboard.html` — manager/owner dashboard: sales reports with date/payment/customer filters and CSV export, outstanding credit, EFT records, cash drops, cash-ups, staff access/role management, menu catalogue, stock control and audit trail.
- `auth.js` — shared Supabase browser client and active-staff/role guard.

## Supabase
Project: `https://patemxbffkquryeehpfx.supabase.co`

The browser uses the project's publishable key only. Never put a Supabase service-role or secret key in frontend code. RLS and database RPCs enforce access and transaction rules; client-side role checks are only for navigation and display.

## Staff onboarding
Do not enable public sign-up. Once the system has passed acceptance testing, each staff member registers once through the approved onboarding process. A manager/owner must assign the role in the database after verifying the staff identity. Staff must never be allowed to assign or elevate their own role.


## Operational controls
- Inventory tracking is opt-in per menu item. Managers set opening quantity and low-stock threshold; completed sales deduct tracked stock in the same database transaction. Insufficient stock blocks the sale. Existing menu items remain untracked until opening counts are entered.
- Managers can manage cashier access. Only owners can assign manager/owner roles. The last active owner cannot be demoted or deactivated. Staff role/status changes are audited.
- Sales reports can be filtered by date range, payment method and search term, then exported as CSV.
- EFT receipt files remain private and are shared with managers using short-lived signed links.

## Database migration source
The live project currently contains a migration history. The most recent operational migrations are mirrored under `supabase/migrations/`. Earlier baseline security/schema migrations still need to be exported and committed before a clean-room database rebuild can be considered reproducible. Do not apply the latest files to a fresh project without first restoring that baseline migration set.

## Deploy preview safely
1. Connect this private GitHub repository to Cloudflare Pages.
2. Set the production branch to `main`.
3. For the development preview, use the `development` branch / its preview deployment.
4. Framework preset: None. Build command: leave empty. Build output directory: `/`.
5. Do not merge `development` into `main` or promote a preview until the owner approves the tested release.


## Release gates still open
- Complete a clean-room migration export: the original baseline schema/security migration source files are not yet mirrored in this repository.
- Build and verify invite-only, one-time staff registration. Keep public self-sign-up disabled until owner approval.
- Run authenticated cashier and manager acceptance tests; there are currently no staff auth accounts in this project.
- Confirm opening stock quantities before enabling stock tracking on any live menu item.
- Agree and implement audited void/refund, purchase receiving, supplier and expense workflows before relying on those functions for accounting.
- EFT/Card currently records a payment reference and private receipt; it is not a connected bank/card gateway. Wallet or gateway activation requires the provider's merchant integration and credentials.
- Configure a Cloudflare Pages development preview and test the final domain/auth redirect settings before production.

## Acceptance checks before launch
- Sign in as cashier and confirm access is limited to POS.
- Sign in as manager/owner and confirm access to management dashboard.
- Confirm unauthenticated and inactive users cannot access protected data or RPCs.
- Test cash, EFT/card (including receipt upload), credit sale, credit repayment, cash drop approval and cash-up.
- Verify database totals and audit records after every transaction.
- Test mobile layout and print receipts.
- Confirm Cloudflare Auth redirect URLs and site URL are configured for the final domain.
