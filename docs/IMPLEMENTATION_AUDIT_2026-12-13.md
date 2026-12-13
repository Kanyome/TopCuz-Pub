# TopCuz Pub — implementation audit (2026-12-13)

## Connected project
- GitHub: `222020520/TopCuz-Pub`
- Supabase project ref: `patemxbffkquryeehpfx`
- Production branch remains `main`; changes are staged on `development`.

## Verified live database snapshot
- Applied migrations recorded by Supabase: 16.
- Auth users: 0.
- Staff profiles: 0.
- Menu items: 34.
- POS sales: 0.
- POS audit events: 0.
- The active POS inventory table is `public.menu_items`.
- Sales are created through `public.create_pos_sale`; stock deduction is handled by `private.deduct_menu_stock_on_sale` on insert into `public.pos_sales`.

## Security work completed
- Found `public.decrement_stock(bigint, integer)` was SECURITY DEFINER and executable by `anon`.
- Applied migration `revoke_anon_execute_legacy_stock_rpc` to Supabase.
- Verified after migration: anonymous execution = false; authenticated execution = false. Only the database owner retains EXECUTE.
- Legacy tables `pos_expenses`, `pos_purchases`, `pos_suppliers`, and `pos_items` have RLS enabled and no current anon/authenticated table privileges. Obsolete anonymous policies are removed in the open PR, with records preserved.
- `public.pos_items` has RLS enabled and no policies. This is deny-by-default and currently reported as an informational advisor finding, not a public exposure.
- Public POS RPC wrappers are executable by authenticated users only; private SECURITY DEFINER implementations contain staff-role checks.
- Browser code uses a Supabase publishable key; no service-role key was found in the inspected frontend files.

## Migration source drift — unresolved
Supabase reports 16 applied migrations. The repository's `main` migration directory contains only six SQL migration files, so ten historical migration source files are not mirrored in Git. The development branch has additional unmerged security migrations. Do not reset the database, replay a guessed baseline, or merge a reconstructed schema until the original migration history is recovered or a reviewed schema baseline is generated and tested against a disposable database.

## Application readiness
- No staff accounts have been registered; this is consistent with the decision to onboard staff once the system passes acceptance testing.
- No sales or audit events exist yet.
- No GitHub Actions workflow run was returned for the security PR commit; automated validation is not currently demonstrated.
- The app README describes Cloudflare Pages as the hosting target and keeps public self-registration disabled pending owner approval.

## Business rules to confirm before changing
- POS VAT calculation currently uses 15%.
- Cash-up / cash-drop calculations currently assume an opening float of N$500.
- Credit-payment logic applies a 20% late adjustment after 15 days, once per credit record.
These values are preserved pending owner confirmation.

## Next actions
1. Recover the ten missing historical migration SQL files from their original source or backups.
2. Build a disposable test database from the recovered migrations and compare its schema with the live project.
3. Add repeatable automated checks for RLS, role permissions, POS sale calculations, stock deduction, cash-up, credit repayment, and manager approvals.
4. Test cashier, manager, and owner accounts in the test environment before staff onboarding.
5. Review and merge the security PR only after CI and schema compatibility checks pass.
6. Deploy the app only after acceptance testing and explicit owner approval.
