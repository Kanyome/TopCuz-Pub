# TopCuz Pub staff account onboarding

## Account model

- Public staff self-registration stays disabled.
- Staff accounts are created only by an authenticated, active manager or owner through the `staff-invite` Edge Function.
- Managers may invite cashiers only.
- Owners may invite cashiers and managers. Owner role assignment is deliberately not offered through invitations.
- The invitee receives a one-time email link, chooses a password on `set-password.html`, and is then routed to the POS or management dashboard based on the database-assigned role.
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

4. The owner signs in at `/login.html` using that email and temporary password, then changes it to a strong private password through the account/password settings flow. Do not share the temporary password with anyone else.
5. Verify the owner can open the management dashboard and see the Staff & roles section.

This manual bootstrap is intentionally separate from public web registration. Do not add a public "first user becomes owner" endpoint.

## Supabase Auth configuration required before invitations

In Supabase Dashboard → **Authentication → URL Configuration**:

- Add `https://topcuz-pub.westernj.workers.dev/set-password.html` to the allowed redirect URLs.
- Confirm the production Site URL is the same Workers origin (or the approved canonical production origin).

In Supabase Dashboard → **Authentication → Settings**:

- Disable public/new user sign-ups. Admin invitations from the Edge Function are still the intended onboarding path.
- Ensure email delivery/SMTP is configured and test invitation delivery before inviting staff.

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
10. Expired/invalid invite links fail safely and require a fresh invitation.

## Not yet done

This change adds source code only. It does not deploy the Edge Function, change live Supabase Auth settings, create the first owner, or publish the Cloudflare site. Complete those steps only after the pull request has been reviewed and approved.
