# TopCuz Pub staff account onboarding

## Account model

- Public staff self-registration stays disabled.
- Only management creates staff profiles and assigns their roles.
- The staff member does not fill in a registration form or choose their own role.
- An authenticated, active manager or owner sends a one-time invitation to the staff member's email address.
- Managers may invite cashiers only. Owners may invite cashiers and managers. Owner role assignment is deliberately separate.
- The invitee opens the secure email link and chooses their own password on `set-password.html`.
- If a staff member forgets their password, they enter their registered staff email on `login.html` and request a password-reset link. The reset link returns to `set-password.html`, where they choose a new password.
- The reset response is intentionally generic so the login page does not disclose whether an email address has an account.
- The email address is used for sign-in and password recovery; it does not create a profile or grant a role.
- Staff profile and role records are created server-side using the Supabase service role. The browser never receives the service-role key.
- Every successful invitation is written to `public.pos_audit`.

## First owner bootstrap (one time)

The live project currently has no Auth users, staff profiles, or staff roles. The first owner therefore cannot be invited by the application yet.

1. In the Supabase Dashboard for project `patemxbffkquryeehpfx`, open **Authentication → Users** and create the owner's account manually. Use the owner's real email address and a strong unique password known only to the owner. Mark the email as confirmed in the dashboard if the account is being created as the initial administrator.
2. Copy the new Auth user's UUID.
3. In **SQL Editor**, run the following after replacing the two placeholders with the Auth user's UUID and the owner's display name:

```sql
begin;

insert into public.staff_profiles (user_id, display_name, is_active)
values ('<AUTH_USER_UUID>'::uuid, '<OWNER_DISPLAY_NAME>', true);

insert into public.staff_roles (user_id, role, assigned_by)
values ('<AUTH_USER_UUID>'::uuid, 'owner', null);

commit;
```

4. The owner signs in at `/login.html` using that email and temporary password. The owner can use the forgot-password link to set a private password.
5. Verify the owner can open the management dashboard and see the Staff & roles section.

This manual bootstrap is intentionally separate from public web registration. Do not add a public "first user becomes owner" endpoint.

## Supabase Auth configuration required before invitations and resets

In Supabase Dashboard → **Authentication → URL Configuration**:

- Add `https://topcuz-pub.westernj.workers.dev/set-password.html` to the allowed redirect URLs.
- Confirm the production Site URL is the same Workers origin (or the approved canonical production origin).

In Supabase Dashboard → **Authentication → Settings**:

- Disable public/new user sign-ups. Admin invitations from the Edge Function are still the intended onboarding path.
- Ensure email delivery/SMTP is configured and test both invitation and password-reset delivery before inviting staff.
- Review the Invite user and Reset password email templates so they use the configured redirect URL correctly.

## Edge Function deployment

Deploy `supabase/functions/staff-invite/index.ts` as function name `staff-invite` with JWT verification enabled (`verify_jwt = true`). The standard Supabase Edge Function environment variables are used:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Never copy the service-role key into `auth.js`, HTML, Cloudflare Pages variables exposed to the browser, or Git.

The function currently restricts browser origins to `https://topcuz-pub.westernj.workers.dev`. If the production origin changes, update the allowlist deliberately and redeploy.

## Acceptance test checklist

1. No anonymous user can sign up through the application.
2. A signed-out visitor cannot access `dashboard.html` or `pos.html`.
3. The first owner can sign in and see staff management.
4. Owner can invite a cashier and a manager; manager can invite a cashier only.
5. Manager cannot invite another manager or an owner.
6. Invited staff receives an email link, sets a password, and is redirected to the correct workspace.
7. A cashier cannot open the manager dashboard or use management RPCs.
8. An inactive staff profile is denied access even if the Auth account still exists.
9. An invitation is recorded in `pos_audit`.
10. A staff member can request a password-reset email using their registered email, set a new password, and sign in.
11. An unknown email address does not produce a different on-screen response from a known account.
12. Expired/invalid invite and reset links fail safely and require a fresh link.

## Deployment status

The onboarding code has been merged into the `development` branch only. It is not yet deployed to the live Cloudflare site. Supabase Auth settings, Edge Function deployment, first-owner creation, and end-to-end email/browser tests remain outstanding. Do not publish or enable invitations until those prerequisites are completed and approved.
