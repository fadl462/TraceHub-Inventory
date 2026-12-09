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
