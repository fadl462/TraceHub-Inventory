# Registration fix — v48

## What changed
The registration handler previously passed plain `{ sql, values }` objects to
Cloudflare D1's `DB.batch()`. D1 expects an array of prepared statements.
Registration now prepares and binds each SQL statement before submitting the
batch.

## Safety
- No database migration was added or changed.
- No staging or production database was modified.
- No production Worker, Pages project, or `main` branch was changed.
- The existing registration SQL and trial-plan lookup were left unchanged.

## Important verification
The screenshots supplied show the `companies`, `auth_sessions`, and
`subscriptions` table structures. They do not show the `subscription_plans`
rows or their `code` values. Therefore this package does not assume or change
the trial-plan code. If registration still fails after deploying this fix,
the next check is the exact `subscription_plans` row and the Worker exception
log.
