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
