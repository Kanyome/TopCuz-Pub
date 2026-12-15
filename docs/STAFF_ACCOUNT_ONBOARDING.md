# TopCuz Pub — administrator-managed staff accounts

## Account rules

- Public sign-up is disabled.
- Only the owner administrator continues to sign in with the administrator email and password. Managers and cashiers sign in with assigned usernames and passwords.
- Managers and owners create all staff accounts from Management → Staff & roles.
- Cashiers and other non-administrator staff sign in with a username and password only. They do not need an email address.
- No staff invitation, email verification, or staff password-reset email is used.
- Username and role assignment are controlled by management; staff cannot create accounts or elevate their own role.
- Staff passwords must be at least 8 characters and contain uppercase letters, lowercase letters, and a number. Symbols are allowed.
- Managers may create and manage cashier accounts. Owners may create and manage cashier and manager accounts. Owner account access remains restricted to the existing owner/administrator process.

## How Supabase authentication works internally

Supabase Auth uses an email identifier for its password-grant API. To support username-only staff access without asking staff for email addresses, the trusted staff-accounts Edge Function creates new staff Auth users with a reserved internal address in the staff.topcuz.invalid domain. This domain is reserved and cannot receive email. The internal address is never displayed in the UI or returned to the browser.

The public staff-login Edge Function looks up the username in staff_profiles, checks that the profile is active and has an allowed staff role, then asks Supabase Auth to verify the supplied password and issue a normal Supabase session. It returns only the session tokens, not the internal email identifier. Invalid usernames and passwords receive the same response.

Existing staff accounts that already have real Auth emails can be assigned a username in the Staff & roles table. Their existing Auth identity remains unchanged; after assignment they can sign in using their username. If an existing password does not meet the 8–128 character mixed-character policy, management must reset it before the staff member can sign in. Only the owner administrator uses email sign-in. Manager accounts, like cashier accounts, must be assigned usernames and use username/password sign-in.

## Database migration

The migration supabase/migrations/20261215120000_add_staff_usernames.sql adds a nullable username field and a case-insensitive unique index to the existing staff_profiles table. Existing profiles are not assigned guessed usernames. Management must assign each manager and cashier a username from the dashboard before username login will work.

Do not create a parallel profiles table. Existing staff_profiles, staff_roles, role guards, and RLS remain the source of staff identity and permissions.

## Edge Functions

Deploy both functions to Supabase project patemxbffkquryeehpfx after reviewing this PR and applying its migration:

    supabase functions deploy staff-accounts --project-ref patemxbffkquryeehpfx
    supabase functions deploy staff-login --project-ref patemxbffkquryeehpfx

- staff-accounts: JWT verification must be enabled. It independently validates the caller's Auth token and active manager/owner role before creating accounts, assigning usernames, or resetting passwords.
- staff-login: JWT verification must be disabled because the user is not signed in yet. It accepts only username/password, checks the active profile and role server-side, delegates password verification to Supabase Auth, and applies a server-side per-username/source-IP throttle (8 failed attempts per 15-minute window).
- The Edge Functions require the platform-provided SUPABASE_URL, a server-side secret/service-role key, and SUPABASE_ANON_KEY (or supported publishable key) for the Auth password verification call.
- Never put service-role/secret keys in browser JavaScript, HTML, GitHub, or Cloudflare public assets.
- Do not enable public Auth sign-up.

The previous staff-invite email function is no longer used by the dashboard. Retire or disable the deployed legacy endpoint when this release is approved; simply merging this PR does not delete an already deployed Supabase Edge Function.

## First-time rollout / existing staff

1. Apply the username migration only after reviewing the SQL and confirming a backup/rollback plan.
2. Deploy staff-accounts and staff-login.
3. Keep the owner administrator on the existing email-based login. Managers and cashiers must be assigned usernames.
4. Sign in as management and assign usernames to existing cashier and manager accounts. Do not guess or auto-generate usernames.
5. Give each staff member their username and initial password through a secure channel.
6. New staff accounts are created in the dashboard; select only the role that management has authorised.
7. Do not change or delete existing Auth users during rollout.

## Acceptance checklist

- [ ] Existing owner administrator can still sign in with email and password.
- [ ] Email sign-in is rejected for non-administrator staff; they must use their username.
- [ ] An existing cashier or manager with an assigned username can sign in with username/password.
- [ ] A newly created cashier can sign in with username/password without an email address or email delivery.
- [ ] Wrong username and wrong password return the same generic error.
- [ ] Inactive staff cannot sign in, even with a correct password.
- [ ] Cashier is redirected to POS and cannot access management routes or management RPCs.
- [ ] Manager can create cashiers but cannot create manager/owner accounts.
- [ ] Owner can create cashier/manager accounts; owner assignment remains restricted.
- [ ] Management can assign usernames to existing staff and reset staff passwords.
- [ ] Passwords shorter than 8 characters or missing uppercase/lowercase/number are rejected.
- [ ] Staff creation, username assignment, and password resets are recorded in pos_audit.
- [ ] No service-role key or internal .invalid email is exposed in browser responses.
- [ ] Test on mobile and on the Cloudflare preview before merging/deployment.

## Release safety

This PR is a preview only. The migration is not applied, the Edge Functions are not deployed, and the Cloudflare Worker is not changed by these GitHub commits. Merge and production rollout require the owner's approval after review and acceptance testing.
