# TopCuz Pub — Point of Sale & Management

A mobile-friendly static web application backed by Supabase. The application is served by a Cloudflare Worker using Workers Static Assets; it has no frontend build step.

## Application pages
- `index.html` — branded splash page.
- `login.html` — administrator email sign-in and staff username/password sign-in. Public registration is disabled.
- `pos.html` — cashier POS: menu search/categories, stock-aware cart, discounts, cash/EFT/card/credit sale, private EFT receipt uploads, printable receipts with VAT/discount/change, credit repayments and cash-up.
- `dashboard.html` — manager/owner dashboard: sales reports with date/payment/customer filters and CSV export, outstanding credit, EFT records, cash drops, cash-ups, staff access/role management, menu catalogue, stock control and audit trail.
- `auth.js` — shared Supabase browser client and active-staff/role guard.

## Supabase
Project: `https://patemxbffkquryeehpfx.supabase.co`

The browser uses the project's publishable key only. Never put a Supabase service-role or secret key in frontend code. RLS and database RPCs enforce access and transaction rules; client-side role checks are only for navigation and display.

The browser connection is configured in `tenant-config.js`, loaded before `auth.js`. For a new customer installation, replace its project URL and publishable key with that customer's own project values. Each customer must own their Supabase organisation/project and their Cloudflare hosting account; the provider must not retain privileged access after handover. See `docs/CUSTOMER_OWNED_DEPLOYMENT_RUNBOOK.md`. The current migration folder is not yet a complete clean-room baseline, so do not bootstrap a new project from it until that baseline is reconstructed and tested.

## Staff onboarding
Do not enable public sign-up. An active manager/owner creates staff accounts in the dashboard and issues each person a username plus an initial password. Staff do not enter email addresses, receive invitation/verification emails, or self-register. Only the owner administrator keeps email-based sign-in; managers and cashiers sign in with assigned usernames.

The dashboard invokes the staff-accounts Edge Function to create accounts, assign usernames to existing staff, and reset staff passwords. The staff-login Edge Function maps a username to the corresponding Supabase Auth identity and delegates password verification to Supabase Auth. Supabase Auth still requires an internal email identifier, so new staff accounts use a reserved @staff.topcuz.invalid identifier that is never shown to users or used for mail. The service-role/secret key remains server-side only. See docs/STAFF_ACCOUNT_ONBOARDING.md.

## Operational controls
- Inventory tracking is opt-in per menu item. Managers set opening quantity and low-stock threshold; completed sales deduct tracked stock in the same database transaction. Insufficient stock blocks the sale. Existing menu items remain untracked until opening counts are entered.
- Managers can manage cashier access. Only owners can assign manager/owner roles. The last active owner cannot be demoted or deactivated. Staff role/status changes are audited.
- Sales reports can be filtered by date range, payment method and search term, then exported as CSV.
- EFT receipt files remain private and are shared with managers using short-lived signed links.

## Database migration source
The live project currently contains a migration history. The most recent operational migrations are mirrored under `supabase/migrations/`. Earlier baseline security/schema migrations still need to be exported and committed before a clean-room database rebuild can be considered reproducible. Do not apply the latest files to a fresh project without first restoring that baseline migration set.

## Cloudflare Workers deployment

This repository is configured as an **assets-only Cloudflare Worker**. The Wrangler configuration serves the root-level HTML and JavaScript files directly; no Vite, React, npm build, or Worker entry-point script is required.

- Worker name: `topcuz-pub`
- Static asset directory: repository root (`.`)
- Wrangler config: `wrangler.jsonc`
- Asset exclusions: `.assetsignore` keeps README/docs, Supabase migrations/functions, and repository/configuration files out of the public asset bundle.
- Build command: leave empty (there is no frontend build step).
- Cloudflare Preview Build command: `npx wrangler preview`. The `previews: {}` block in `wrangler.jsonc` is required for this command.
- Production deployment command: `npx wrangler deploy`.
- Local development/preview: `npx wrangler dev`.

**Do not use `npx wrangler preview` as the production deployment command.** It is only for the configured Cloudflare preview-build flow. Production remains a separate deployment using `npx wrangler deploy`.

Keep production on `main`; validate changes on a separate branch/preview first. Do not merge to `main`, deploy, or promote a production version until the owner approves the tested release. A GitHub commit alone does not deploy or change the live Worker.

## Release gates still open
- Complete a clean-room migration export: the original baseline security/schema migration source files are not yet mirrored in this repository.
- Apply the staff username migration and deploy staff-accounts (JWT verification on) and staff-login (JWT verification off, with server-side validation and Supabase Auth password verification). Keep public self-sign-up disabled. No SMTP or staff email redirects are required for staff accounts.
- Run authenticated cashier and manager acceptance tests after assigning usernames to existing non-administrator staff accounts.
- Confirm opening stock quantities before enabling stock tracking on any live menu item.
- Review cash-up treatment of credit repayments. The current credit repayment screen does not record a payment method, while the cash-up calculation currently counts cash sales and drops only. Do not rely on cash-up reconciliation until the owner confirms the repayment method and the accounting logic is updated.
- Agree and implement audited void/refund, purchase receiving, supplier and expense workflows before relying on those functions for accounting.
- EFT/Card currently records a payment reference and private receipt; it is not a connected bank/card gateway. Wallet or gateway activation requires the provider's merchant integration and credentials.
- Verify the Cloudflare development preview and final domain/auth redirect settings before production.

## Acceptance checks before launch
- Confirm the Worker serves `/`, `/login.html`, `/pos.html`, `/dashboard.html`, `/set-password.html`, and `/auth.js`.
- Confirm unknown paths return 404 rather than silently serving the splash page.
- Sign in as cashier using the assigned username and confirm access is limited to POS.
- Sign in as the owner administrator using email and confirm access to the management dashboard. Sign in as a manager using the assigned username and confirm access to the management dashboard.
- Confirm staff accounts can be created, assigned usernames, deactivated, and have passwords reset by authorised management.
- Confirm unauthenticated and inactive users cannot access protected data or RPCs.
- Test cash, EFT/card (including receipt upload), credit sale, credit repayment, cash drop approval and cash-up.
- Verify database totals and audit records after every transaction.
- Test mobile layout and print receipts.
- Confirm Cloudflare Auth redirect URLs and site URL are configured for the final domain.
