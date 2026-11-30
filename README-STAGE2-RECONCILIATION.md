# TraceHub Stage 2 — Existing plan reconciliation

Replace the previously uploaded `cloudflare/migrations/0003_seed_subscription_plans.sql` with the file in this package.

The existing staging DB has a Free Trial row with code `free_trial`, 10 assets, 2 users and USD. This migration changes that row's code to the canonical backend code `trial` while preserving its primary key, so existing subscriptions keep their plan reference.

It then upserts Essential, Professional, Business and Enterprise by unique code. The migration is idempotent for the observed staging state and for a database where the free plan is already called `trial`.

IMPORTANT:
- This is a replacement for the earlier 0003 file, not an additional migration.
- Do not apply it until the replacement file is committed to the migration branch and reviewed.
- Do not rerun the old 0003 migration.
- It does not apply or modify any production database.
