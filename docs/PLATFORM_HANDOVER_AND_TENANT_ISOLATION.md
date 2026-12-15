# TopCuz Pub — Platform maintenance and shop handover security model

## Purpose

TopCuz Pub is software supplied to independent shops. The software provider must be able to maintain and improve the application without retaining access to a customer's business records after handover.

This document defines the required boundary before the existing single-shop authentication model is extended or activated.

## Non-negotiable access rules

### Platform provider / platform administrator

The platform administrator is an account in the software provider's control plane, not a staff member of any customer shop.

Allowed:
- Create a shop subscription / licence record and initialise a shop environment.
- Provision the first Shop Owner account using a one-time setup flow.
- Publish application updates, monitor public service availability, and troubleshoot code using non-customer diagnostics.
- Revoke or renew a software licence according to the licence terms.

Not allowed after handover:
- Read sales, customers, cash-ups, EFT records, credit accounts, stock, suppliers, purchases, receipts, staff passwords, or shop settings.
- Create, edit, delete, export, or impersonate shop users.
- Change shop prices, inventory, transactions, or operational settings.
- Use a hidden support login, impersonation mode, shared service credential, or support backdoor.

### Shop Owner

- Owns the shop's business data and controls its shop environment.
- Uses the owner email/password sign-in.
- Creates and manages cashier accounts and any future shop managers.
- Controls products, prices, stock, business settings, sales, reports, and staff access.
- Can revoke the platform provider's access at handover.

### Cashier

- Uses an administrator/owner-assigned username and password (minimum 8 characters with uppercase, lowercase, and a number).
- Can perform only cashier workflows.
- Cannot manage shop users, settings, prices, reports, or other restricted management functions.

## Critical architecture finding

The current TopCuz production database is a **single-shop schema**, not a multi-tenant SaaS schema. It has no shop/tenant table and no tenant identifier on its business tables. The current staff roles are `owner`, `manager`, and `cashier`; there is no separate platform-provider role.

The live database currently contains these operational tables:
- `menu_items`, `pos_sales`, `pos_credit`, `pos_credit_payments`, `pos_eft`
- `pos_cash_drops`, `pos_cash_ups`, `pos_audit`, `system_settings`
- `staff_profiles`, `staff_roles`, `manual_cashiers`
- Legacy tables `pos_items`, `pos_expenses`, `pos_purchases`, `pos_suppliers` (direct API access is already revoked)

The live database inspection found 50 menu items, 1 sale, 2 staff profiles, and 2 staff-role records. These records must not be reassigned, copied, deleted, or exposed to another shop as part of the new architecture without a separately approved migration plan.

The existing username migrations and `staff-login` / `staff-accounts` functions are in GitHub main but have not been activated in the production Supabase project. Do not deploy them unchanged: their current role model grants `owner` and `manager` shop-data access and does not represent a platform provider that must have no shop-data access.

## Recommended trust boundary for the stated privacy requirement

A shared Supabase project with tenant-aware RLS is useful for ordinary SaaS isolation, but it does not meet the strongest interpretation of "the provider cannot access or change shop data" while the provider retains project-owner, database-owner, or service-role credentials. Supabase service/secret keys bypass RLS, and project administrators can access the database outside the application.

For the strict handover requirement, use a **separate customer-owned Supabase project for each shop**:

1. The provider's control plane stores only licence/provisioning metadata (shop identifier, licence status, deployment/config reference, and non-sensitive technical health).
2. Each shop's operational database, Auth users, Storage bucket, and secrets live in a separate Supabase project owned by that shop.
3. The initial Shop Owner account is established through a one-time, short-lived setup flow. The owner sets or changes the private credential; the provider never receives or stores the final password.
4. During handover, transfer project ownership / organisation control to the customer and remove provider membership, service credentials, and any temporary setup access.
5. The shop's browser app connects directly to that shop's project with its publishable key. The provider's platform control plane does not proxy operational data.
6. Software updates are delivered as application releases. Database migrations must be customer-authorised and run with the customer's controlled migration credentials or an owner-approved update workflow; the provider must not retain a permanent privileged database credential.

This is the architecture that makes the "no access after handover" promise technically meaningful. If instead all shops share one provider-owned Supabase project, the product can enforce strong RLS between shops, but the provider cannot honestly promise that it is technically unable to access customer data.

## Handover lifecycle

1. **Provisioning:** Platform administrator creates a licence and an isolated shop environment. No shop business data is copied into the provider control plane.
2. **Owner setup:** A one-time setup invitation is delivered to the shop owner. The owner sets their own password and verifies their account.
3. **Initial staff:** The owner creates cashier accounts. If the provider must create the first cashier during setup, that action is completed before handover and is recorded in the shop's audit log.
4. **Handover:** Owner confirms receipt, changes any temporary credentials, and accepts control of the shop project. Provider access and temporary credentials are revoked.
5. **Maintenance:** Provider publishes code and uses aggregate uptime/build diagnostics only. No tenant data or tenant admin console is available to the provider.
6. **Support:** Customer supplies redacted logs or explicitly exports selected diagnostic information. No standing data access or impersonation is introduced.

## Required implementation phases

### Phase 1 — freeze and correct the identity model
- Keep current production login and database unchanged.
- Do not deploy the existing staff username migrations/functions until the new role boundary is implemented.
- Replace the ambiguous global `owner` concept with distinct control-plane and shop roles in the design.
- Ensure platform identity is not inserted into `staff_profiles` or `staff_roles`.

### Phase 2 — control plane
- Add a provider-only shop/licence registry in a separate control-plane project.
- Store no sales, stock, customer, receipt, or staff-password data there.
- Add provisioning state transitions and an immutable handover record.
- Make platform APIs incapable of querying or mutating shop operational databases after handover.

### Phase 3 — isolated shop environment
- Build a repeatable customer-owned project bootstrap.
- Create the shop owner and cashier onboarding flow.
- Apply shop-specific RLS, storage policies, audit controls, and role checks.
- Keep cashier data access narrower than Shop Owner access.
- Ensure all operational RPCs, storage paths, and background jobs are shop-bound.

### Phase 4 — validation and handover
- Add automated cross-shop isolation tests for every operational table and RPC.
- Prove that an account in Shop A cannot read or write Shop B.
- Prove that the provider identity has no project membership, no data API access, and no active secrets after handover.
- Test owner and cashier flows with dedicated test accounts.
- Only then plan migration of any existing shop data, with a separately approved, reconciled transfer.

## Acceptance tests before release

- Platform administrator cannot sign in to the shop dashboard or POS.
- Platform administrator cannot read shop rows through the Data API.
- Platform administrator cannot call shop management RPCs or read Storage objects.
- Platform administrator has no project membership or usable service/secret key after handover.
- Shop Owner can manage only their own shop and its staff.
- Cashier can perform only allowed cashier tasks.
- No role can change its own tenant/shop assignment.
- Shop A cannot read, update, delete, or infer Shop B records.
- Revoking the owner's access or licence does not silently expose or delete shop data.
- No support impersonation, hidden account, or shared owner credential exists.

## Current production safety status

- No production schema, data, Auth, Storage, or Edge Function changes are made by this architecture document.
- The existing System Control Centre migration remains applied.
- PR #35 is merged into main; this document is a separate preview-only change.
- Existing shop data remains untouched.
