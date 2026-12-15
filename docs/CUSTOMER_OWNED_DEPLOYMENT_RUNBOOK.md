# Customer-owned shop deployment and handover runbook

## Non-negotiable ownership boundary

A production shop installation is customer-controlled end to end:

- The customer owns the Supabase organisation and project, including billing, database, Auth, Storage, secrets, backups, and project-owner membership.
- The customer owns the Cloudflare account/Worker, custom domain, GitHub deployment repository, and deployment credentials.
- The customer creates and retains the Shop Owner identity. The Shop Owner creates cashiers.
- The software provider supplies source releases and technical guidance. The provider does not retain a project member, database credential, service-role/secret key, Cloudflare token, deployment token, or support login after handover.
- The provider must not proxy shop operations through a provider-owned API or control-plane service.

A provider-hosted Worker or provider-owned Supabase organisation is not a completed customer handover. The customer must control the production hosting and data plane.

## What the provider may retain

A separate provider control plane may contain only product/licensing records such as:
- internal licence identifier and status;
- customer business name and billing/contact details where contractually needed;
- release channel and software version;
- coarse service availability information that contains no shop records.

It must never contain sales, stock, menu prices, customer lists, cash-ups, EFT receipts, credit balances, staff credentials, database dumps, or operational audit records. Do not store customer project secrets or privileged access tokens there.

## Per-shop provisioning sequence

1. **Customer organisation:** the customer signs up for Supabase and creates an organisation under their own billing account. The customer—not the provider—chooses the organisation, region, plan, and project.
2. **Customer project:** the customer creates a separate Supabase project inside that organisation and keeps its owner role. Project creation can incur recurring charges; show the current quote and obtain the customer's agreement before creating it.
3. **Application hosting:** the customer creates or uses their own Cloudflare account, Worker, domain, and GitHub repository. The provider may supply a release archive or reviewed source update; the customer controls when it is deployed.
4. **Shop-specific browser config:** replace the values in `tenant-config.js` with the new project's HTTPS project URL and browser-safe `sb_publishable_...` key. This file is intentionally public. Never put a secret/service-role key in it.
5. **Database bootstrap:** install the complete, reviewed baseline schema and migrations into the new project using the customer's own authorised CLI session. Do not apply the existing migration folder to a clean project until the missing original baseline migrations have been reconstructed, ordered, and tested.
6. **Owner setup:** the customer creates the first Shop Owner account using a one-time setup process. The customer retains the final credentials. Do not send the provider the password.
7. **Cashier setup:** the Shop Owner creates cashier accounts and issues their usernames/passwords. No provider account is created in the shop's staff tables.
8. **Validation:** run the release acceptance tests with customer-owned test accounts. Confirm the Worker points only to the customer's project and all operational tables, RPCs, Storage and Auth are in that project.
9. **Handover:** customer rotates any temporary credentials, confirms ownership of Supabase, Cloudflare, GitHub and the domain, then removes any temporary provider invitation. Verify provider access is absent.
10. **Maintenance:** provider publishes signed/tagged source releases and migration notes. Customer reviews and deploys them. Any database migration is executed by the customer or by a customer-approved, time-limited workflow. No standing privileged access is retained.

## Shop-specific browser configuration

`tenant-config.js` contains only:
- `supabaseUrl`: the customer's project URL;
- `supabasePublishableKey`: the customer's publishable key.

The application loads this file before `auth.js`. The shared client refuses to initialise if the config is missing or malformed. A publishable key is expected to be visible in browser code; database RLS and RPC authorization remain mandatory. A publishable key is not a substitute for access policies.

## Important current repository limitations

- The existing production project is still the original single-shop installation. This change does not migrate or copy its data.
- The repository currently has a partial migration history; the original baseline schema/security migrations are not all mirrored here. A clean-room customer project cannot safely be bootstrapped until that baseline is exported/reconstructed and tested.
- The existing `staff-login` and `staff-accounts` functions/migrations have not been activated in production and must not be deployed unchanged as a provider identity model. The provider is not a shop role.
- This configuration change only makes the browser's Supabase endpoint configurable. It does not create a customer project, migrate data, deploy a Worker, provision users, or complete handover.
- No new Supabase project is created by this PR. Project creation requires the customer's organisation selection and a current cost quote/approval.

## Release and handover acceptance checklist

- [ ] Customer is organisation owner and controls Supabase billing.
- [ ] Customer is Worker/domain owner and controls deployment credentials.
- [ ] Customer owns the GitHub deployment repository or has an equivalent release approval mechanism.
- [ ] `tenant-config.js` points to the customer's project and contains only the publishable key.
- [ ] No production frontend or Edge Function points to another shop's project.
- [ ] Complete baseline schema and all migrations are installed and verified.
- [ ] Shop Owner can manage the shop and create cashiers.
- [ ] Cashier cannot access owner-only functions or records.
- [ ] Provider identity is absent from shop Auth users and staff role tables.
- [ ] Provider has no Supabase project membership, privileged key, Cloudflare token, deployment token, or hidden support login.
- [ ] Customer confirms that the provider cannot access sales, customers, stock, cash, receipts, staff or settings after handover.
- [ ] Customer controls and tests backups and restore procedures.

## Rollback and data protection

Do not point a customer installation at the provider's existing project as a temporary fallback. If setup fails, leave the customer installation unavailable until its own project is repaired. Never copy one shop's data into another shop's project. Any migration of the existing TopCuz data is a separate, customer-approved export/import with reconciliation and a tested rollback plan.
