# TopCuz Pub — release-readiness audit

Audit date: 2026-12-13  
Repository: `222020520/TopCuz-Pub`  
Supabase project: `patemxbffkquryeehpfx`  
Scope: repository, Cloudflare Worker configuration, Supabase live metadata, RLS/policies, RPC definitions, staff onboarding, POS accounting paths.

## Executive result

**Not production-ready for staff onboarding or live financial operations yet.** The existing architecture is viable: static HTML/JavaScript on Cloudflare Workers Static Assets, with Supabase Auth, RLS, and database RPCs. The live Supabase project is healthy. However, clean-room database reproducibility, end-to-end staff acceptance tests, cash reconciliation semantics, and deployment safeguards remain incomplete.

## Verified facts

- Supabase project status: `ACTIVE_HEALTHY`; PostgreSQL 17.
- Live database migration history contains 16 applied migrations.
- Repository contains only 8 SQL migration source files. The original baseline migrations are not all present, so a fresh environment cannot be reliably rebuilt from this repository.
- Live data snapshot: 34 menu items, 0 staff profiles, 0 staff roles, 0 POS sales, and 0 POS audit events.
- No authenticated cashier/manager/owner acceptance test can be completed until test accounts are provisioned in a non-production environment.
- Supabase reports zero deployed Edge Functions. The repository contains the `staff-invite` function source, but the live invitation endpoint is not deployed; staff invitations will fail until the function, required secrets, SMTP, and redirect configuration are deployed and verified.
- The Supabase security advisor currently reports one informational finding: `public.pos_items` has RLS enabled and no policies. This is a legacy table and currently deny-by-default.
- The performance advisor reports unused indexes. Given the currently empty transaction tables, do not remove those indexes based on this snapshot.
- Legacy `pos_expenses`, `pos_purchases`, `pos_suppliers`, and `pos_items` still have old anonymous policies in catalog metadata, but the live table grants returned no `anon` or `authenticated` privileges for those tables. The policies are therefore not currently reachable through the Data API; the cleanup migration in development should still be applied only after review.
- The private `eft-receipts` bucket is not public, limits files to 5 MB, and restricts MIME types to JPEG, PNG, and PDF.
- The main application calls database RPCs for sale creation, credit repayment, and cash-up. Sale creation re-reads live menu prices and validates stock/payment data inside the database transaction.
- The current cash-up RPC counts opening float (N$500), cash sales, and cash drops.
- Credit repayment currently has no payment-method field in the POS UI or database RPC. The cash-up calculation does not include credit repayments. If repayments are received in cash, the drawer expected amount will be understated by those repayments. Confirm the repayment tender policy before changing accounting logic.
- The live business rules currently include 15% VAT and a 20% late credit adjustment after 15 days, applied once per credit record. These have been preserved.
- At initial inspection, the repository had no `.github/workflows` directory and no automated test gate. This audit branch adds a static validation workflow; the latest run on commit `1ba4213` completed successfully. A first version of the new email-regex regression assertion failed on the development merge; the corrected assertion is staged in draft PR #10. The workflow checks configuration and inline JavaScript syntax, not live database transactions.
- None of the inspected repository branches had branch protection enabled. The production `main` branch SHA remained unchanged during this audit.
- PR #6 merged into `development` without the later `previews: {}` fix. The development branch therefore lacked the preview configuration at audit time; this audit branch restores it.
- The manager dashboard had an incorrectly double-escaped email regex that rejected ordinary valid addresses such as `staff@example.com`. This was corrected on the audit branch and a regression assertion was added to the static validation script.

## Changes staged on this audit branch

1. Add `previews: {}` to `wrangler.jsonc` so the configured Cloudflare Preview Build command `npx wrangler preview` has the required configuration.
2. Clarify the distinction between Cloudflare Preview Build (`npx wrangler preview`) and production deployment (`npx wrangler deploy`). The frontend has no framework build step.
3. Add a dependency-free GitHub Actions static validation workflow. It checks the Wrangler config, required static pages, asset exclusions, shared auth script references, browser credential patterns, and inline JavaScript syntax.
4. Fix the staff invitation email validation regex and add a regression assertion to the static validation script.
5. Add this audit report so the remaining release blockers are explicit.

The initial audit PR merged into `development` (not `main`). A follow-up draft PR #10 contains the corrected static-test assertion and updated audit findings; its latest GitHub Actions run passed. Do not merge the follow-up until reviewed.

## Required before launch

### Blockers
- Restore the missing baseline SQL migrations from their original source or a verified database backup. Compare the restored migration set against the live schema before any rebuild or migration replay.
- Resolve the cash-up/credit repayment accounting rule. Either record repayment tender type and count only cash repayments, or formally define all repayments as cash and include them in expected drawer cash. Add database tests for the chosen rule.
- Run authenticated acceptance tests for cashier, manager, and owner roles in a safe test environment.
- Verify staff-invite Edge Function deployment, required secrets, SMTP delivery, allowed redirect URLs, one-time invitation, password setup, and password recovery. Keep public sign-up disabled.
- Verify the Cloudflare preview build and runtime routes on the preview URL before production promotion. Direct route probes from this audit environment failed at DNS resolution, so the live Worker could not be independently confirmed as up or down.

### Hardening
- Enable branch protection/rules for `main`: require pull requests, require the static validation check, and restrict force pushes/deletion.
- Apply and verify the legacy-table cleanup migration after confirming no required workflow depends on those tables.
- Add repeatable database tests for RPC grants, role boundaries, discounts, stock concurrency, VAT rounding, credit late fees, repayments, cash drops, cash-ups, and audit events.
- Add explicit approval/void/refund controls and audited supplier/purchase/expense workflows before using those workflows for accounting.
- EFT/Card currently records a reference and private receipt; it is not a connected payment gateway. Do not present it as a confirmed bank/card settlement.

## Safety boundary

This audit branch does not change the live Supabase database, Cloudflare dashboard, production Worker, or `main`. No staff invitations, financial transactions, schema mutations, merge, or production deployment were performed.
