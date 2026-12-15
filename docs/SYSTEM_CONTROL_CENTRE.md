# System Control Centre

Management dashboard settings for business profile, POS preferences and inventory defaults. The interface is restricted to owner/manager accounts. Values are stored in `public.system_settings` with RLS using the existing `private.has_staff_role` helper. Inserts and updates create `system_setting_changed` audit events in `public.pos_audit`.

The maintenance panel performs read-only checks of authentication, menu access, recent sales access and audit access. The saved dashboard refresh interval now triggers a refresh and health check while the dashboard is visible; it pauses while the page is hidden. It does not create/restore backups, rotate secrets or mutate Supabase project-level Auth, Storage or Edge Function configuration. Currency (NAD) and timezone (Africa/Windhoek) are intentionally locked.

Release: review PR, then separately approve/apply migration; verify manager/owner writes, cashier denial and audit rows; preview Cloudflare; production promotion requires separate approval.
