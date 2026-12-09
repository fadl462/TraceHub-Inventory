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
