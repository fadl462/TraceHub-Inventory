# TraceHub Stage 2 — corrected for existing staging schema

The active migration is `cloudflare/migrations/0012_seed_subscription_plans.sql`. Apply it after `0001_initial_schema.sql` and `0002_auth_support.sql`.

The staging `subscription_plans` table has no UNIQUE index on `code` (the only unique index observed is the primary key on `id`). This migration therefore deliberately does not use `ON CONFLICT(code)`.

It:
- Renames `free_trial` to `trial` without changing the existing row ID.
- Sets Free plan to 10 assets, 2 users and USD.
- Updates existing paid tiers by code.
- Inserts missing paid tiers only when no row with that code exists.
- Can be rerun against the observed staging data without creating duplicate paid plans.

Before execution, inspect whether there are already duplicate plan codes:
`SELECT code, COUNT(*) AS count FROM subscription_plans GROUP BY code HAVING COUNT(*) > 1;`

Do not apply to production. This is a staging data reconciliation migration, not a full application deployment.
