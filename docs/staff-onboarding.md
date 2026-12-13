# Supabase staff invitation deployment

The `staff-invite` Edge Function is the trusted server-side path used by the manager dashboard. It creates an invited Auth user, creates the matching `staff_profiles` and `staff_roles` rows, and records a `pos_audit` event. It does not expose a public registration flow.

## Required project configuration

1. Deploy this function to the existing Supabase project `patemxbffkquryeehpfx`.
2. Keep Edge Function JWT verification enabled (`verify_jwt = true`).
3. Ensure the function has the platform-provided `SUPABASE_URL` and either `SUPABASE_SECRET_KEYS` (preferred) or `SUPABASE_SERVICE_ROLE_KEY`. Never put a secret/service-role key in Cloudflare assets, browser JavaScript, GitHub files, or Wrangler variables exposed to the client.
4. Set the Edge Function secret `TOPCUZ_APP_ORIGIN` to the exact HTTPS origin of the deployed staff website, currently `https://topcuz-pub.westernj.workers.dev` (omit a trailing slash). If a custom domain is adopted later, update this secret and the Supabase Auth redirect allow-list.
5. In Supabase Authentication URL Configuration, set the Site URL to the staff website origin and allow the exact redirect URL `https://topcuz-pub.westernj.workers.dev/set-password.html`. Add the equivalent URL for any approved custom domain or preview host only when needed.
6. Configure a working SMTP provider and invitation email template in Supabase Auth before sending real invitations.

## Deploy from a trusted workstation

From the repository root, after linking the CLI to the stated project:

```sh
supabase functions deploy staff-invite --project-ref patemxbffkquryeehpfx
```

Do not use `--no-verify-jwt`. The function independently verifies the caller's Supabase user and active database role before using its server-side key.

## Permission model

- Active managers can invite cashier accounts only.
- Active owners can invite cashier, manager, or owner accounts.
- Cashiers, inactive profiles, and users without a staff role cannot invite anyone.
- Staff receive an invitation email and set their own password at `/set-password.html`.
- The function compensates by deleting a newly invited Auth user and related rows if profile, role, or audit creation fails.

## Acceptance test after deployment

1. Sign in as an active owner and invite a test cashier email address you control.
2. Confirm a new invited user appears in Supabase Authentication > Users and that matching rows exist in `staff_profiles` and `staff_roles`.
3. Confirm a `staff_invited` row exists in `pos_audit`.
4. Open the invitation email, set a password, and sign in through `/login.html`.
5. Confirm the cashier can access POS but cannot open the management dashboard.
6. Sign in as a manager and verify that inviting a manager/owner is rejected.
7. Do not invite production staff until the owner has approved the test and the email/redirect settings are confirmed.


## Role enforcement and transaction visibility

The application deliberately uses the existing `staff_profiles` and `staff_roles` tables; do not create a parallel `profiles` table. The browser reads the signed-in user's active staff profile and role for navigation only. Database RLS policies and role-checking RPCs remain the authorization boundary.

- Managers and owners can read all POS sales, credit, EFT, cash-up and cash-drop records for reporting.
- Cashiers can read only rows they created in POS sales, credit, credit payments, EFT and cash-ups.
- Cash-drop records are management-only because a manager/owner approves and records the drop.
- Menu items are readable by active staff; menu, inventory and staff changes are restricted to manager/owner RPCs.
- The login role selector is a convenience check. The database role is always authoritative; a mismatch signs the session out.
- Sign out clears the Supabase session and returns to `/login.html`.

## Role-access acceptance checks

Run these checks with one active cashier and one active manager/owner after applying the migration:

1. Cashier signs in choosing **Cashier** and reaches `/pos.html`.
2. Cashier choosing **Manager / Owner** is signed out and receives an authorization message.
3. Manager choosing **Cashier** is signed out and receives an authorization message.
4. Cashier can read their own POS sale, credit, EFT, credit-payment and cash-up rows, but cannot read another cashier's rows.
5. Cashier cannot read cash-drop records or the audit trail.
6. Manager/owner can read all operational records and the audit trail.
7. Cashier attempts to call menu, inventory or staff-management RPCs directly; each must return a permission error.
8. An inactive staff profile or a user without a staff role cannot read staff data or execute POS RPCs.
9. Sign out from either page; refresh the protected page and confirm it returns to login.
