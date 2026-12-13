# Consolidated Markdown Documentation

This file combines the Markdown documentation files that were previously distributed across the project. Each section retains its original filename as a heading.

## cloudflare/DEPLOYMENT-TRIGGER.md

TraceHub staging deployment trigger.
The staging Worker deployment is managed through Cloudflare Builds.

---

## cloudflare/README-STAGING.md

# TraceHub Cloudflare staging foundation

This folder is a staging foundation, not a completed migration of the Express API.

## Build the authoritative D1 schema without a local shell

The repository workflow `.github/workflows/d1-schema-build.yml` installs the backend
lockfile dependencies on a GitHub-hosted runner, runs the existing Sequelize schema
exporter, and publishes `cloudflare/migrations/0001_initial_schema.sql` as the
`tracehub-d1-schema` workflow artifact. Run it from GitHub Actions using **Run workflow**
on the `cloudflare-deployment` branch. Do not apply the artifact until it has been
reviewed.

## Staging configuration still required

1. Create the staging D1 database in Cloudflare and replace the placeholder
   `database_id` in `wrangler.toml` with its real ID.
2. Set Worker secrets `JWT_SECRET` and `RESEND_API_KEY`.
3. Set non-secret Worker vars `EMAIL_FROM`, `CLIENT_URL`, and `ALLOWED_ORIGINS`
   to the actual sender and frontend origin(s).
4. Review both SQL migrations and apply them to the staging D1 database only.

## Current scope

The Worker exposes health checks, `/api/auth/*`, selected public-content and
Super Admin endpoints, and the company dashboard endpoints implemented in
`src/routes/company-api.js`: `/api/reports/overview`,
`/api/reports/intelligence-overview`, `/api/reports/ai-insights`,
`/api/reports/fleet-insights`, `/api/reports/assignment-tracking`,
`/api/notifications/*`, and public `GET /api/faqs`.

This is still a partial Express-to-Worker migration. The D1 schema exporter is
the authoritative source for the existing Sequelize business tables.
`0002_auth_support.sql` adds Worker-specific session and rate-limit tables.
Other Express API route groups (including asset, assignment CRUD, user, billing,
and location operations) have not yet been ported and must not be treated as
available on this Worker.

---

## cloudflare/REGISTRATION-FIX-v48.md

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

---

## cloudflare/reports/STAGE-1-AUDIT-AND-D1-PLAN.md

# TraceHub Cloudflare Migration — Stage 1 Audit

## Source inspected
- Project archive: `TraceHub-Inventory-main(6).zip`
- Backend source files scanned: 142
- Sequelize model files: 31 (plus central `models/index.js` registry)
- Existing Cloudflare implementation: `src/routes/auth.js` and `REGISTRATION-FIX-v48.md` only

## Static Sequelize usage audit
Generated with the repository's dependency-free script:

| Candidate pattern | Count |
|---|---:|
| Model reads | 316 |
| Model writes | 81 |
| Include/join patterns | 34 |
| Sequelize operators | 98 |
| Model-instance methods | 192 |
| Transactions | 0 |
| Raw queries | 0 |
| Literal/function patterns | 0 |

These are static candidate matches, not unique SQL statements or confirmed runtime database operations. Review each match in context during porting.

## Registered model inventory
Company, User, SubscriptionPlan, Subscription, Payment, AssetCategory, CustomFieldDefinition, Asset, AssetCustomFieldValue, Location, AssetLocationEvent, AssetInspection, Assignment, Notification, AuditLog, PasswordReset, DepreciationProfile, SiteContent, Testimonial, Faq, FooterLink, CmsPage, Coupon, PlatformSettings, NewsletterSubscriber, BlogPost, DocArticle, FeatureRequest, DocReadProgress, FeatureRequestVote, BlogComment, DisposalCase.

## Existing association groups
- Company: users, subscriptions, payments, asset categories, custom fields, assets, locations, assignments, notifications, audit logs, disposal cases.
- Subscription: plan and payments.
- Asset: category, custom field values, current location, location events, inspections, assignments, disposal cases.
- Location: assets and asset location events.
- User: location scans, inspections, assignments, notifications, audit logs, password resets, feature requests and disposal review/approval attribution.
- AssetCategory: depreciation profile and assets.
- BlogPost: comments.
- FeatureRequest: votes and creator attribution.

## D1 schema export status
The repository's `backend/scripts/export-d1-schema.js` is the intended authoritative exporter. It loads all registered Sequelize models, syncs them to a temporary SQLite file and reads the resulting SQLite schema. It is safe by design with respect to the application's configured database because it sets `DB_DIALECT=sqlite` and an isolated temporary `SQLITE_STORAGE` before loading the model registry.

The export has **not** been executed successfully in this environment: `sequelize` and `sqlite3` are not installed and package-registry access is unavailable. Therefore no generated migration is included in this audit package. A hand-written approximation would not be a safe substitute for the model-generated schema.

## Confirmed product constraints
- Free/trial plan user limit: 2.
- Currency: USD.
- User limit must count the company administrator as one of the two accounts.
- Keep work on `cloudflare-deployment`; do not merge into `main` or apply migrations to production during this stage.

## Recommended implementation sequence
1. Generate the authoritative SQLite DDL using the project exporter in an environment with the locked backend dependencies available.
2. Review D1 compatibility, foreign keys, indexes, uniqueness, defaults and timestamp representations; split any unsupported or unsafe operations into reviewed migrations.
3. Add Worker entry point, Wrangler configuration, bindings and environment validation.
4. Implement shared D1 helpers/repositories and authentication/session/rate-limit/email modules required by the existing auth route.
5. Port registration/login/user/company/subscription endpoints first; preserve tenant scoping and API response contracts.
6. Port assets, locations, assignments, inspections, disposal and remaining feature groups with tests.
7. Test staging end-to-end before considering a production migration.

## Important limitations
- A configured staging Worker URL in frontend code does not prove the Worker exists or is healthy.
- The current Cloudflare auth route imports modules that are absent from the current Cloudflare source tree.
- The current Cloudflare folder does not yet contain a Worker entry point, Wrangler configuration or generated D1 migration.
- Do not deploy the current partial Cloudflare folder as a complete API.

---

## frontend/DEPLOYMENT-CHECK.md

# TraceHub Inventory Deployment Check

Frontend deployment pipeline verified.
Platform: Cloudflare Pages
Framework: React + Vite
Production branch: main
Build command: npm run build
Output directory: dist

---

## frontend/README.md

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

---

## PATCH-INSTRUCTIONS.md

# TraceHub global branding, pricing and Super Admin settings patch

## Included changes
- Applies the supplied official TraceHub horizontal logo, white logo and radar icon consistently through the shared brand component and favicon.
- Aligns the default blue and green palette with the supplied logo colours (blue `#3865B0`, green `#6DC283`, supporting blue `#4792CF`).
- Removes the public country/region pricing selector and serves one global USD plan list.
- Adds Monthly / Annual pricing display. Annual prices are set to 10 monthly payments (two months free): Essential $290, Professional $690, Business $1,790, Enterprise from $4,990.
- Adds Cloudflare Worker API handling for `/api/plans`, `/api/site-content`, and `/api/platform-settings/*` so the corresponding public and Super Admin screens can load and save supported settings.
- Adds visible error and retry states instead of leaving Super Admin pages on indefinite loading spinners.
- Adds D1 migration `0024_global_usd_annual_pricing.sql` to remove stored regional price overrides, set annual prices, enforce USD, and set official logo paths in existing platform settings.

## Apply
1. Extract this ZIP into the root of the `cloudflare-deployment` branch, preserving folder paths and replacing matching files.
2. Commit the changes to `cloudflare-deployment`.
3. Let the Cloudflare Pages and Worker deployments complete.
4. Confirm the Worker deployment includes the new `cloudflare/src/platform-settings.js` module.
5. Confirm Cloudflare applies D1 migration `0024_global_usd_annual_pricing.sql`. Do not manually rerun it if it is already recorded as applied.
6. Reopen the public pricing page and the Super Admin pages: Homepage & login content, Branding, Email / SMTP, and Payments.

## Important configuration notes
- The Worker must have an `ENCRYPTION_KEY` secret configured before a new SMTP password or Flutterwave secret/encryption key can be saved. Use the same key already used to encrypt existing values if those encrypted values must remain decryptable by a compatible service. Never send the key in chat or commit it to Git.
- The SMTP send-test and Flutterwave connection-test controls are intentionally shown as unavailable in this Worker build. This patch restores settings-page loading and safe settings persistence; it does not pretend that SMTP delivery or payment checkout testing has been implemented.
- The annual selector changes the displayed public plan price. The public “Get started” buttons still lead to free registration; annual subscription checkout selection must be tested in the authenticated billing flow before annual payments are accepted.
- No existing asset, customer, payment or subscription records are deleted or converted. The migration only standardizes plan currency/annual pricing and removes regional plan overrides.

## Validation performed
- Worker JavaScript syntax checks passed.
- Backend plan controller JavaScript syntax check passed.
- Frontend JS/JSX syntax transpile check passed for 74 files.
- EN/FR/ES locale JSON validation passed.
- SQLite smoke test passed for migration `0024`, platform branding columns, and site-content insert shape.
- Full Vite production build was not run in this environment because frontend dependencies are not installed here.

---

## README-2FA-SECURITY-FIX.md

# TraceHub 2FA security fix

This patch closes a login bypass in the Cloudflare Worker authentication flow.

## Previous behavior
The login endpoint returned `requiresTwoFactor` plus a raw `userId`. The 2FA verification endpoint accepted that user ID and a TOTP code without requiring evidence that the password had first been verified.

## Corrected behavior
- Successful password verification for a 2FA-enabled user returns a signed `twoFactorToken` with a five-minute expiry.
- The verification endpoint requires that challenge token plus the TOTP code.
- The server verifies the challenge signature, expiry, purpose and type, then loads the user from the token subject.
- The client must submit `{ "twoFactorToken": "...", "token": "123456" }` to `/api/auth/login/verify-2fa`.

## Files
- `cloudflare/src/auth/auth-service.js`
- `cloudflare/src/routes/auth.js`

Do not deploy until the frontend 2FA client is updated to pass `twoFactorToken` instead of `userId`, and the login/2FA flow is tested in staging.

---

## README-PATCH-INSTRUCTIONS.md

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

---

## README-PATCH.md

# TraceHub session persistence, official logo and brand-blue correction

## Files
This patch contains only the changed frontend files and the official logo assets:
- `frontend/src/api/client.js`
- `frontend/src/context/AuthContext.jsx`
- `frontend/src/components/ProtectedRoute.jsx`
- `frontend/src/components/TraceHubMark.jsx`
- `frontend/src/layouts/AuthLayout.jsx`
- `frontend/src/index.css`
- `frontend/tailwind.config.js`
- `frontend/public/branding/tracehub-horizontal-white.png`
- `frontend/public/branding/tracehub-horizontal-color.png`
- `frontend/public/branding/tracehub-radar.png`

## What this fixes
1. Uses the exact supplied horizontal TraceHub logo artwork in both white and colour variants.
2. Places a restrained animated radar sweep over the official radar mark. Respects `prefers-reduced-motion` and the existing `animate={false}` prop.
3. Updates the default blue, secondary blue and green to the supplied logo palette. The login hero background now uses the official brand blue `#3865B0`, rather than the previous dark navy.
4. Fixes session restoration when the access token has expired but a refresh token remains.
5. Allows `/auth/me` to trigger access-token refresh. The previous interceptor excluded every `/auth/*` route, which unintentionally excluded `/auth/me`.
6. Stops logging users out on temporary network errors or server 5xx responses. Protected pages remain on the current route and show a retry option instead of redirecting to login.
7. When a refresh token is genuinely rejected, only the two auth-token keys are removed (not all local storage), and the original route is preserved in `returnTo` for after login.

## Apply
1. Extract the ZIP into the root of the `cloudflare-deployment` branch.
2. Preserve folder paths and replace the matching files; add the three PNG assets under `frontend/public/branding/`.
3. Commit and allow the Pages deployment to finish.
4. Test: sign in, open `/admin`, refresh the browser, navigate to `/admin/companies`, refresh again, and confirm the same page remains open. Also test a normal expired access token with a valid refresh token.

No D1 migration, Worker secret, or database change is required.

---

## README-PORTAL-TOPBAR-AND-OVERVIEW-API-FIX.md

TRACEHUB — PORTAL TOP BAR + PLATFORM OVERVIEW API FIX

Files in this patch:
- frontend/src/layouts/SuperAdminLayout.jsx
- frontend/src/layouts/DashboardLayout.jsx
- cloudflare/src/index.js

Changes:
1. Removes “Visit Public Website” from both portal sidebars.
2. Adds “Visit Public Website” to each portal top bar. It opens the public homepage in a new tab and keeps the portal session open.
3. Registers the missing Super Admin Worker API routes:
   - GET /api/super-admin/dashboard
   - GET /api/super-admin/ai-insights
   - GET /api/super-admin/companies
   - PATCH /api/super-admin/companies/:id/status
4. Uses the existing D1-backed handlers in cloudflare/src/superadmin-dashboard.js and cloudflare/src/superadmin-companies.js. Those modules are not replaced by this patch.

WHY THE OVERVIEW WAS SHOWING “NOT FOUND”:
The frontend was requesting /api/super-admin/dashboard, but cloudflare/src/index.js did not register that route. The Worker therefore returned its default 404 JSON response. The same missing route registration affected AI insights and Super Admin company requests.

DEPLOYMENT:
- Extract this ZIP into the repository root, preserving paths.
- Commit and push to cloudflare-deployment.
- Deploy the frontend through Cloudflare Pages as usual.
- IMPORTANT: Deploy the Cloudflare Worker separately from the cloudflare/ directory using the existing staging configuration and DB binding. A Pages deployment alone will not update the API Worker.
- No D1 migration is included or required by this routing/layout patch.

VALIDATION:
- `node --check cloudflare/src/index.js` passed.
- Full frontend production build was not run because dependencies are not installed in this environment.
- After Worker deployment, verify `/api/health`, then sign in as Super Admin and open `/admin`. The overview endpoint should return dashboard JSON rather than the default 404.

---

## README-PORTAL-WEBSITE-BUTTON-CLEANUP.md

# TraceHub – Public Website Button Cleanup

This patch updates the Visit Public Website control in both portal layouts.

Changes:
- Removes the small circular external-link icon inside the button.
- Keeps the blue pill styling and white label.
- Keeps the public website opening in a new tab (`target="_blank"`).
- No API, Worker, database, or routing changes.

Files:
- frontend/src/layouts/SuperAdminLayout.jsx
- frontend/src/layouts/DashboardLayout.jsx

Deployment:
1. Extract this ZIP into the repository root and replace the matching files.
2. Commit and push to `cloudflare-deployment`.
3. Allow Cloudflare Pages to deploy.

No Worker deployment or D1 migration is required.

---

## README-PORTAL-WEBSITE-BUTTON-STYLE.md

# TraceHub – Portal Website Button Styling

## Changes
- Updated the **Visit Public Website** control in both the Super Admin and Company portal top bars.
- Matched the theme switcher's compact rounded-pill shape and small circular icon treatment.
- Added a solid TraceHub primary-blue background, white text, subtle shadow, and darker hover state so the action is visually prominent.
- Preserved the existing public homepage destination and new-tab behaviour.

## Files
- `frontend/src/layouts/SuperAdminLayout.jsx`
- `frontend/src/layouts/DashboardLayout.jsx`

## Deployment
Extract this ZIP into the repository root, replace the two matching files, then commit and push to `cloudflare-deployment`. No Worker deployment or D1 migration is required for this styling-only change.

---

## README-STAGE2-RECONCILIATION.md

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

---

## README-STAGE2.md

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

---

## README-TraceHub-Blog-Visual-Refresh-COMPLETE.md

# TraceHub Blog Visual Refresh — Completion Patch

This consolidated package completes the blog image refresh for all 61 article topics dated after 10 August 2026. It includes the nine Batch 03 assets plus the final 34 assets, and its three seed files retain all 61 image references from Batches 01–03 and this final set.

## Included
- 43 WebP cover assets: 9 from Batch 03 and 34 final remaining topics.
- Updated English, French and Spanish seed files with all 61 refreshed cover references.
- D1 migrations `0021_refresh_blog_cover_images_batch_03.sql` and `0022_refresh_blog_cover_images_remaining.sql`.

## Installation
1. Confirm migrations `0019` and `0020` have already applied successfully to staging.
2. Extract this ZIP at the repository root, preserving folders. It safely includes the Batch 03 files even if you already committed them.
3. Commit the files to `cloudflare-deployment`.
4. Let the staging Worker build run. It should apply any pending migrations `0021` and `0022` in order before deploying the Worker.
5. Confirm both migrations complete successfully. Then inspect the blog listing and sample article pages in English, French and Spanish.

## Notes
- If migration `0021` is already recorded as applied, Wrangler will skip it and continue to `0022`.
- Existing article text, publication dates, schedule, routes and frontend rendering are not changed by this patch.
- Each article uses the same topic-specific cover image across English, French and Spanish.
- The visual set includes Black professionals, White professionals and mixed teams in credible asset-management environments.
- No database was modified and no deployment was performed while preparing this patch.

---

## README-TraceHub-Blog-Visual-Refresh-Final.md

# TraceHub Blog Visual Refresh — Final Remaining Images

This patch completes the remaining 34 article topics dated after 10 August 2026. The first 27 topics are handled by the previously supplied batches 01–03.

## Included
- 34 distinct WebP cover assets in `frontend/public/blog/`.
- Updated English, French and Spanish seed files for the same 34 slugs (102 language references).
- One D1 migration: `cloudflare/migrations/0022_refresh_blog_cover_images_remaining.sql`.

## Install
1. Extract the ZIP at the repository root, preserving folders.
2. Commit the files to `cloudflare-deployment`.
3. Allow the staging Worker build to run. Its deploy command applies pending D1 migrations before deploying the Worker.
4. Confirm migration `0022` succeeds, then inspect the blog listing and several article detail pages in EN, FR and ES.

## Notes
- This patch does not change article text, publication dates, scheduling, routes, or frontend rendering.
- D1 migration updates existing `blog_posts` rows for all three locales.
- The cover assets are square, optimized WebP files suitable for the current image-card crop.
- The generated scenes intentionally show a mix of Black, White and mixed professional teams in realistic asset-management environments.
- No database was modified and no deployment was performed while preparing this patch.

---

## README-USD-ONLY-PATCH.md

# TraceHub Inventory — USD-only currency patch

This patch makes USD the only supported currency throughout TraceHub Inventory.

## Files changed

- `cloudflare/migrations/0023_enforce_usd_only.sql` — normalizes existing demo/test currency labels in companies, assets, assignments, disposal cases, payments, and subscription plans to `USD`. Monetary amounts are deliberately left unchanged, as confirmed by the project owner that existing non-USD records are test/demo data.
- `frontend/src/pages/assets/AssetCreate.jsx` — removes the foreign-currency selector and exchange-rate helper; asset purchase prices are entered directly in USD.
- `frontend/src/pages/settings/SettingsPage.jsx` — replaces company currency selection with a fixed USD-only reporting-currency notice.
- `frontend/src/pages/assignments/AssignmentCreate.jsx` — removes the hire-fee currency selector.
- `frontend/src/pages/superadmin/Plans.jsx` — always submits subscription plans in USD.
- Backend controllers enforce USD on company updates, asset creation/updates, hire fees, disposal proceeds, and subscription plan creation/updates.
- Removes the obsolete authenticated FX-rate API route.
- Updates the relevant documentation in English, French, and Spanish.

## Installation

1. Extract the ZIP at the repository root, preserving folders.
2. Commit the included files to `cloudflare-deployment`.
3. Allow the existing staging deployment workflow to apply migration `0023_enforce_usd_only.sql` and deploy the application.
4. Verify that company settings, asset registration, assignments, disposal, reports, billing, and Super Admin plan prices show USD only.

Do not manually run the migration if the deployment workflow has already applied it. D1 records the migration by filename.

## Data note

Migration `0023` changes currency codes only. It does not multiply, divide, or otherwise alter any stored amounts. This is intentional because the existing non-USD records were confirmed to be demo/test data.

---

## README.md

# TraceHub Cloudflare migration workspace

The public frontend remains on Cloudflare Pages. The API and database migration is being developed separately from the existing `main` deployment.

## First migration artifact: authoritative D1 schema export

The current backend defines its relational schema through Sequelize models and associations. Do not hand-convert only a subset of those models: missing columns or foreign keys would cause runtime failures and/or data loss.

From the `backend` directory, run:

```bash
npm install
npm run cloudflare:schema
```

This runs Sequelize against a temporary SQLite database, syncs the complete model graph, and writes `cloudflare/migrations/0001_initial_schema.sql`. The temporary database is outside the project and is deleted after export. The live development/production database is not opened or modified.

Review the generated SQL before applying it. Then, from the repository root, create a D1 database and apply the migration with Wrangler:

```bash
npx wrangler d1 create tracehub-inventory
npx wrangler d1 migrations apply tracehub-inventory --local
npx wrangler d1 migrations apply tracehub-inventory --remote
```

Do not apply the migration to a database containing important data until a backup and a tested import plan exist. This schema export is only the database-structure milestone; it does not yet make the existing Sequelize controllers compatible with D1. The API data-access layer and all controller queries must be migrated and tested before switching the frontend's API URL.

---

## SCHEMA-REVIEW.md

# TraceHub D1 schema review

## Source
Generated by the repository's GitHub Actions workflow from the Sequelize models and supplied as `0001_initial_schema.sql`.

## Automated checks performed
- SQLite parsed and executed the complete DDL successfully.
- Business tables created: 32
- Explicit indexes created: 18
- Foreign-key targets missing: 0
- Foreign-key violations on empty schema: 0
- `subscription_plans.userLimit` default in reviewed migration: 2

## Changes made in the reviewed copy
1. Changed `subscription_plans.userLimit` default from 3 to 2 to match the confirmed maximum of two users per company.
2. Removed `PRAGMA foreign_keys = ON`; Cloudflare D1 enforces foreign keys by default. D1's documentation explains that changing `foreign_keys` inside a migration transaction cannot be used to toggle enforcement.

## Important limitations
- This is a structural DDL validation using SQLite, not a live Cloudflare D1 migration test.
- No rows or seed data are included in this schema export. Subscription plan records must be inserted/seeded separately.
- The auth support migration (`0002_auth_support.sql`) is separate and must be reviewed/applied after this base schema.
- The migration has not been applied to any D1 database.
- The complete Express API has not been migrated merely by creating these tables.

## D1 deployment gate
Before applying to staging, confirm the staging D1 database ID and test both migrations against a disposable/staging database. Then run `PRAGMA foreign_key_check` and verify expected table/index counts.

---

## SEQUELIZE_TO_D1_PORT.md

# Sequelize-to-D1 migration inventory

The current API is built around Sequelize models and controller-level Sequelize operations. D1 is accessed through its SQL binding (`env.DB.prepare(...)`), not through the existing Sequelize SQLite/PostgreSQL connection. A database URL swap is therefore not a valid migration.

## Generate the source inventory

From `backend/`, run:

```bash
node scripts/audit-sequelize-usage.js
```

This writes `cloudflare/reports/sequelize-usage.json`. It is a dependency-free static inventory of candidate reads, writes, joins, transactions, raw queries, operators, and model-instance methods. Review matches in context before porting them.

## Porting rules

1. Preserve existing API request/response shapes and tenant scoping.
2. Replace controller use of Sequelize models with explicit D1 repositories; do not create a fake Sequelize shim.
3. Use parameterized D1 statements for all values.
4. Use D1 `batch()` for related statements where atomic batch semantics fit; redesign multi-step transactions explicitly and test failure behavior.
5. Replace `include` joins with explicit SQL joins and map rows to the response shape expected by the frontend.
6. Port each feature group with tests before switching its route to D1.
7. Do not run schema migrations against production until the generated SQL has been reviewed and backed up.

## Runtime boundaries to address separately

- `node-cron` must become Cloudflare Cron Triggers or Queues.
- Local/SQLite file persistence is not available in Workers; uploaded files belong in R2.
- Nodemailer SMTP assumptions need a supported email provider/API integration.
- PostgreSQL/SQLite drivers and Sequelize are not the D1 access path.
- Flutterwave remains an external payment integration; secrets must be Worker secrets, not frontend variables.

This document is a migration guide, not a claim that the API has already been ported.

---


---

## Asset registration method selection — 10 December 2026

The asset registration page now starts with two mutually exclusive entry choices:

1. **AI-assisted registration** — opens the existing multi-image intake workflow. Users can upload asset photographs and purchase evidence, run the extraction process, review the suggested values in the asset form, correct any fields, and submit the record.
2. **Manual registration** — opens the existing asset form without displaying the AI upload panel.

A **Change registration method** control returns the user to the choice screen. The initial state is deliberately unselected, so the AI upload area and manual form are not shown together by default. This is a frontend navigation/presentation change; it does not alter the extraction API, upload limits, asset schema, or registration endpoint.

========================================================================
DISPOSAL READINESS SCORE CALCULATION AND LEGACY-ASSET FALLBACK — 13 DECEMBER 2026
========================================================================

Issue observed:
The Asset Detail page displayed "% —" under Disposal Readiness. The Cloudflare
Worker calculated health and failure risk, but did not calculate or persist the
Disposal Readiness score, recommendation, or seven-factor breakdown. The
existing backend Asset Intelligence Engine already defines the intended
weighted formula; the Worker implementation was incomplete.

Updated files:
- cloudflare/src/utils/asset-intelligence.js
- cloudflare/src/routes/assets.js

Changes:
- Ported the established backend Disposal Readiness calculation into the
  Cloudflare intelligence utility. It uses the existing seven factors and
  weights: age (25%), depreciation (15%), maintenance cost (20%), repair
  frequency (15%), health (10%), market value (10%), and criticality (5%).
- Preserved the backend recommendation thresholds and actions: KEEP, REPAIR,
  SELL, REPLACE, or SCRAP.
- New asset registration now calculates and stores disposalReadinessScore,
  disposalRecommendation, and disposalBreakdown.
- Logging an inspection now recalculates and stores Disposal Readiness along
  with health and failure-risk results, because inspection health affects the
  disposal score.
- Existing assets with a blank disposal score receive a calculated fallback
  in the asset API response, using their recorded asset values and category
  depreciation profile. This makes legacy records display a score without
  requiring a database migration or destructive data reset.
- The existing D1 result-column safeguard and JSON response normalization
  remain in place.

Database and deployment safety:
- No database migration is required; the assets table already contains
  disposalReadinessScore, disposalRecommendation, and disposalBreakdown.
- Do not delete, recreate, or clear the D1 database or existing asset records.
- No separate README file is created. This entry is part of the consolidated
  project notes and documentation.

Validation performed on the prepared source:
- Node syntax checks passed for the updated Worker utility and route.
- The disposal calculation was checked against the established backend formula
  using representative asset inputs.
- The registration and inspection persistence paths were checked against the
  existing D1 assets-table columns.
- Existing-asset fallback was added to the shared response formatter.
- These are local source checks only. A live Worker deployment and staging
  verification are still required; the fix is not considered live until the
  new deployment is Ready and the Asset Detail page is retested.

Deployment package:
TraceHub-Disposal-Readiness-Fix.zip
Contains the two updated source files and the consolidated project notes.

Deployment procedure:
1. Extract the ZIP into the repository root, preserving the folder paths.
2. Replace cloudflare/src/routes/assets.js and
   cloudflare/src/utils/asset-intelligence.js in the cloudflare-deployment
   branch with the included versions.
3. Replace the consolidated notes/documentation files with the included
   updated versions, or merge this dated entry if newer notes have since
   been added.
4. Commit and push the changes; allow Cloudflare to deploy the API Worker.
5. Reopen the existing Tecno CAMON 20 asset. Confirm Disposal Readiness shows
   a numeric percentage and recommendation instead of "% —".
6. Confirm the seven-factor breakdown is returned as structured data where
   displayed, and log one valid inspection on a test asset to verify the score
   recalculates and persists.
7. Check a newly registered test asset to verify the initial disposal score
   and recommendation are populated.
========================================================================
