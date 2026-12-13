# TopCuz Pub — Point of Sale & Management

A mobile-friendly static web application backed by Supabase. The site has no build step and is prepared for Cloudflare Pages.

## Application pages
- `index.html` — branded splash page.
- `login.html` — Supabase Auth sign-in. Staff self-registration is intentionally disabled until launch.
- `pos.html` — cashier POS: menu search/categories, cart, discounts, cash/EFT/card/credit sale, private EFT receipt uploads, credit repayments and cash-up.
- `dashboard.html` — manager/owner dashboard: sales, outstanding credit, EFT records, cash drops, cash-ups, staff roles, menu catalogue and audit trail.
- `auth.js` — shared Supabase browser client and active-staff/role guard.

## Supabase
Project: `https://patemxbffkquryeehpfx.supabase.co`

The browser uses the project's publishable key only. Never put a Supabase service-role or secret key in frontend code. RLS and database RPCs enforce access and transaction rules; client-side role checks are only for navigation and display.

## Staff onboarding
Do not enable public sign-up. Once the system has passed acceptance testing, each staff member registers once through the approved onboarding process. A manager/owner must assign the role in the database after verifying the staff identity. Staff must never be allowed to assign or elevate their own role.

## Deploy preview safely
1. Connect this private GitHub repository to Cloudflare Pages.
2. Set the production branch to `main`.
3. For the development preview, use the `development` branch / its preview deployment.
4. Framework preset: None. Build command: leave empty. Build output directory: `/`.
5. Do not merge `development` into `main` or promote a preview until the owner approves the tested release.

## Acceptance checks before launch
- Sign in as cashier and confirm access is limited to POS.
- Sign in as manager/owner and confirm access to management dashboard.
- Confirm unauthenticated and inactive users cannot access protected data or RPCs.
- Test cash, EFT/card (including receipt upload), credit sale, credit repayment, cash drop approval and cash-up.
- Verify database totals and audit records after every transaction.
- Test mobile layout and print receipts.
- Confirm Cloudflare Auth redirect URLs and site URL are configured for the final domain.
