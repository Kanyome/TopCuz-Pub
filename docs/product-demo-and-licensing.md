# TopCuz Pub product demo and licensing architecture

## Product model

TopCuz Pub is a commercial software product. A prospective buyer may explore the product in a public demo without receiving access to any customer's live business data. A buyer must receive a license activation key directly from the product owner before a specific pub/business installation can use its live database.

## Mode separation

### Demo mode
- Public and read-only with respect to all live services.
- Uses only fictional, hard-coded sample records in `demo.html`.
- All actions are in-memory simulations. No localStorage, IndexedDB, cookies, Supabase client, API calls, or live payment providers are used.
- Refreshing or leaving the page discards all demo changes.
- A visible DEMO banner remains present throughout the experience.

### Licensed mode
- A key is issued by the product owner from a vendor-controlled licensing control plane.
- The activation service validates a hash of the key, expiry, status and allowed installation count.
- First successful activation binds the license to a generated installation identity and the named business.
- Reuse from another installation is rejected. A transfer/rebind must be an explicit owner-side action and be audited.
- License status is checked server-side. A client-side flag or localStorage value is never proof of entitlement.
- The licensed tenant's operational database is separate from the vendor's license registry and from every other buyer's business data.

## Required license registry fields

Suggested control-plane table `licenses`:
- `id` UUID primary key
- `key_hash` unique text (never store the plaintext activation key)
- `license_code` non-secret display identifier
- `business_name` text
- `status` enum: `issued`, `active`, `suspended`, `revoked`, `expired`
- `expires_at` timestamptz nullable
- `max_installations` integer default 1
- `created_at`, `created_by`, `updated_at`

Suggested `license_installations` table:
- `id` UUID primary key
- `license_id` foreign key
- `installation_fingerprint_hash` unique text
- `business_name` text
- `activated_at`, `last_verified_at`, `deactivated_at`
- unique constraint on `(license_id, installation_fingerprint_hash)`
- enforce the maximum active installation count transactionally in a server-side function.

Suggested `license_audit_events` table:
- `id`, `license_id`, `installation_id`, `actor`, `event`, `metadata`, `created_at`.

## API contract to implement in the vendor-controlled service

- `POST /v1/licenses/activate`: accepts activation key, installation ID and business name; validates and atomically binds the installation; returns a short-lived signed entitlement.
- `POST /v1/licenses/verify`: validates the signed entitlement and current license state; returns active/suspended/revoked/expired status.
- `POST /v1/licenses/deactivate`: authenticated installation release, where policy permits.
- `POST /v1/admin/licenses`: owner-only issuance endpoint; generates high-entropy keys and stores only their hash.
- `POST /v1/admin/licenses/{id}/suspend`, `/revoke`, `/renew`, `/rebind`: owner-only controls, each audit logged.

Use TLS, strict origin allowlists, request throttling, generic invalid-key responses, constant-time hash comparisons where applicable, short-lived signed entitlements, key rotation, and audit logging. Never put the vendor admin secret or signing secret in browser code.

## Critical enforcement requirement

The activation screen alone does not protect the application. Before production licensing is complete, every live-data access path must fail closed unless the server has verified an active license. This includes database reads, writes, RPCs, file access, realtime subscriptions, and payment/order operations. Do not rely on hiding buttons, route guards, JavaScript booleans, or localStorage.

The existing TopCuz Pub repository currently connects browser pages directly to its own Supabase project. A robust multi-customer release therefore needs a vendor-controlled licensing control plane plus a verified tenant enforcement design. Do not reuse the current single-business Supabase project as the global license registry. Do not expose service-role keys. Do not deploy an unconfigured license UI and call it activation.

## Deployment and acceptance gates

1. Provision a separate vendor-controlled license service and database, distinct from buyer business databases.
2. Configure secrets only in the service's server-side environment.
3. Implement transactional one-installation binding, suspension, revocation, renewal and owner-only issuance.
4. Enforce license validity at every live data boundary, including RLS/RPC/Storage/Realtime as applicable.
5. Test a valid key, invalid key, expired key, suspended key, revoked key, same-key second installation, rebind, service outage and key rotation.
6. Confirm demo mode makes no network requests and cannot read or mutate production data.
7. Test two separate business tenants and verify strict data isolation.
8. Only then enable licensed access and deploy after owner approval.

## Current scope in this branch

This branch introduces the isolated interactive demo sandbox and documents the secure licensing design. It does not create a live licensing registry, issue activation keys, change the existing Supabase database, or deploy the Cloudflare Worker. Those require a separate vendor-controlled licensing service and explicit environment provisioning.
