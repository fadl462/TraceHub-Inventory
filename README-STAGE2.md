# TraceHub Stage 2 — Subscription plan seed

This migration reconciles the five existing plans from `backend/src/seed/plans.js` into D1. It updates rows by plan code without relying on a UNIQUE constraint on `subscription_plans.code`, and preserves the confirmed rules:
- Free trial: 10 assets, 2 users, 30 days, USD.
- Other plan limits and regional prices match the current backend seed.
- All base plan currencies are USD.

## Apply order
1. `0001_initial_schema.sql`
2. `0002_auth_support.sql`
3. `0012_seed_subscription_plans.sql`

Do not apply until the real staging D1 database ID is configured in `cloudflare/wrangler.toml`.
Do not apply to production. Run only against the dedicated staging database first.
