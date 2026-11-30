# TraceHub staging patch — frontend 2FA and migration documentation

Target branch: `cloudflare-deployment` only.

## Replace these two frontend files
- `frontend/src/context/AuthContext.jsx`
- `frontend/src/pages/auth/Login.jsx`

The login context now keeps the signed `twoFactorToken` challenge in component state (not local storage), submits the six-digit authenticator code to `/auth/login/verify-2fa`, and stores access/refresh tokens only after verification succeeds. Users without 2FA continue through the existing login path.

## Correct these two documentation references
- In `README-STAGE2.md`, change `0003_seed_subscription_plans.sql` to `0012_seed_subscription_plans.sql`; describe the migration as reconciliation by plan code rather than claiming `code` has a UNIQUE constraint.
- In `README-STAGE2-RECONCILIATION.md`, replace the old `0003` filename with `cloudflare/migrations/0012_seed_subscription_plans.sql` and state it follows migrations `0001` and `0002`.

## Safety
Do not merge PR #1 or deploy to production as part of this patch. After the files are committed to `cloudflare-deployment`, run the frontend build and Cloudflare Worker typecheck, then test password-only login, 2FA login, invalid/expired challenge, and refresh/logout against staging.
