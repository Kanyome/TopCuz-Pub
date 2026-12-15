# Platform provisioning and licensing architecture

## Purpose

Define how the software provider sells, activates, updates and supports TopCuz Pub while ensuring the shop customer owns and controls the shop's production environment and data.

This document is an architecture boundary and implementation contract. It is not a deployed provisioning service, licence server, or database migration.

## Hard separation: two products, two environments

### A. Customer shop application (this repository)

Each customer receives their own deployment and owns:
- Supabase organisation and project, including billing and project-owner access;
- database, Auth users, Storage, backups, secrets, Edge Functions and logs;
- Cloudflare account, Worker, domain, DNS and deployment credentials;
- shop-specific Git repository or customer-controlled release mechanism;
- Shop Owner and Cashier identities.

The customer shop app must not include provider administrator pages, provider secrets, provider API tokens, or a privileged support identity.

### B. Provider platform control plane (separate repository and separate provider-owned project)

The provider control plane is a separate product, deployed independently from the customer shop application. It may store only:
- licence ID and a hash of the activation secret;
- licence status, plan, issue/expiry dates and renewal state;
- customer/business contact and billing metadata required to administer the software agreement;
- software release channel/version and non-sensitive deployment checklist status;
- coarse uptime/health signals that do not reveal shop business operations.

It must never ingest or store:
- sales, transactions, cash-ups, stock, menu items/prices, orders, customer lists, staff profiles or credentials;
- receipts, EFT evidence, loans, financial reports or operational audit logs;
- database backups/dumps, customer service-role keys, project secrets, Cloudflare tokens or deployment credentials.

No proxy endpoint may forward requests into customer databases. No remote support/impersonation feature is permitted.

## Licensing model

### Licence lifecycle

1. Draft: provider records the commercial agreement and plan.
2. Issued: control plane generates a cryptographically random activation secret once.
3. Activated: customer enters the activation secret in their own installation; activation binds the licence to a customer-generated installation identifier.
4. Active: installation periodically checks licence validity and receives a signed, short-lived entitlement.
5. Grace: if the licence service is temporarily unavailable, the installation uses a bounded offline grace period and clearly warns the owner. Grace must never disable access to shop data or block local exports.
6. Suspended/expired: stop new premium feature activation and show renewal instructions. Do not lock the customer out of their own database, prevent data export, delete records, or disable basic read access to their own records.
7. Transferred/revoked: invalidate the old installation binding and issue a new activation only after an auditable owner-approved transfer.

### Activation secret handling

- Generate at least 256 bits of cryptographically secure randomness on the server.
- Display the full secret once to the provider for delivery to the customer; never log it.
- Store only a keyed hash (HMAC with a server-side secret) or a suitable password hash. Never store plaintext activation secrets.
- Rate-limit activation attempts and make failed responses non-enumerable.
- Bind activation to a random installation ID generated locally by the customer deployment. Do not fingerprint people or collect device identifiers.
- Signed entitlements contain only licence ID, plan/features, installation ID, issued-at, expiry and issuer/audience. They contain no customer business data or secrets.
- Sign entitlements with a private key held only in the provider control plane's secret store. Customer apps receive only the public verification key.
- Rotate signing keys with a documented key ID and overlap period. A key compromise requires revocation and customer notification.

## Handover and provider-access removal

Handover is not complete until:
- customer confirms ownership of the Supabase organisation/project and billing;
- customer confirms ownership of Cloudflare, domain and deployment credentials;
- Shop Owner account is created by the customer; the provider never receives its password;
- all temporary invitations and provider project memberships are removed;
- no provider privileged key, support user, tunnel, proxy, webhook credential or deployment token remains;
- customer confirms the application is connected to their project and can operate independently;
- provider access-removal verification is recorded without reading shop data.

The provider may retain the licence record and non-sensitive commercial support metadata only.

## Maintenance and updates

- Provider publishes versioned source releases, checksums/signatures, release notes and migration notes.
- Customer decides when to deploy an update and runs it using customer-controlled credentials.
- Database migrations are reviewed, backed up and applied by the customer or a customer-approved, time-limited workflow.
- A maintenance support session is customer-initiated and screen-shared or performed on a sanitized reproduction. It must not grant standing production database access.
- Error reports must be scrubbed of personal data, credentials, receipts and business payloads before they leave the customer environment.

## Security model

- Licence validation is an entitlement check, not an authorization mechanism for shop records.
- Customer Supabase RLS, database functions and server-side authorization enforce all business permissions.
- Hiding a button or checking a role in browser JavaScript is not a security boundary.
- The provider control plane cannot authenticate as a Shop Owner, Manager or Cashier.
- No provider administrator identity is inserted into customer `auth.users`, `staff_profiles`, `staff_roles` or any tenant table.
- Every provider control-plane mutation is authenticated, least-privilege, audited and requires MFA.
- The provider control plane must not have a customer project URL plus service-role key pair.

## Provisioning workflow requirements

The eventual provider console may manage only the following stages:
- create customer/licence record;
- issue/reissue/revoke activation secret;
- select plan, term and release channel;
- display customer-owned setup checklist;
- record handover confirmation and access-removal evidence;
- publish maintenance release notices.

It must not have buttons for opening a shop dashboard, browsing shop data, changing prices, creating shop staff, editing inventory, or accessing customer Supabase credentials.

## Implementation sequence

1. Keep the provider control plane outside this customer application repository.
2. Create a separate private repository and a separate provider-owned project only after confirming the provider's hosting/billing choice.
3. Implement the minimal licence schema and server-only activation/signing endpoints.
4. Implement a customer-side licence verifier that accepts signed entitlements and fails safely without blocking customer data access.
5. Build the provider console with licence metadata only.
6. Build customer provisioning instructions and a customer-owned deployment pipeline.
7. Reconstruct and test the full TopCuz database baseline before supporting one-click provisioning.
8. Run a handover exercise with a test shop; verify no provider access remains and that the shop continues to operate if the licence service is offline.

## Explicitly out of scope until separately approved

- Creating a provider Supabase project or Cloudflare account/resource;
- selecting a paid hosting plan or incurring recurring charges;
- creating a separate GitHub repository (requires repository-creation capability/approval);
- creating or rotating production secrets/signing keys;
- modifying the existing TopCuz production project;
- migrating existing shop data or changing production licence enforcement.

## Acceptance criteria

- [ ] Provider control plane runs from a separate repository and deployment.
- [ ] Customer shop application contains no provider console or provider secret.
- [ ] Provider database schema contains only licence and commercial metadata.
- [ ] Activation secrets are shown once and stored only as hashes.
- [ ] Signed entitlements contain no business data.
- [ ] Expiry/revocation never locks customers out of their own data or exports.
- [ ] Customer deployment has no provider project membership, credentials, support account or data proxy.
- [ ] Provider cannot read or alter customer records after handover.
- [ ] Customer can continue operating and exporting data during licence-service outage.
- [ ] A test handover verifies all of the above.
