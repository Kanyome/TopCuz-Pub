# Supabase staff invitation deployment

This legacy email-invitation guide is superseded by STAFF_ACCOUNT_ONBOARDING.md. TopCuz Pub now provisions non-administrator staff with administrator-issued usernames and passwords. Staff do not require email addresses, invitation emails, or verification links.

The staff-invite Edge Function is retained temporarily for deployment-history compatibility but is no longer called by the dashboard. Once the username-authentication release is approved, disable or delete the already deployed legacy function in Supabase. Removing it from GitHub alone does not disable a deployed function.

See the current guide for the migration, Edge Function deployment, permission model, and acceptance tests.
