TRACEHUB SUPER ADMIN DASHBOARD FIX
Target branch: cloudflare-deployment
No database migration is required.

WHY THIS FIX IS NEEDED
The frontend requests:
  GET /api/super-admin/dashboard?granularity=monthly
  GET /api/super-admin/ai-insights

The current Cloudflare Worker does not register these routes. The dashboard therefore remains on its loading spinner.

FILES
1) cloudflare/src/superadmin-dashboard.js
   New module containing the two handlers and Super Admin/session validation.

2) WORKER-INTEGRATION.txt
   Exact import and route changes for cloudflare/src/index.js.

3) FRONTEND-ERROR-HANDLING.txt
   Small change to frontend/src/pages/superadmin/AdminOverview.jsx so failed API requests display an error rather than spinning forever.

IMPORTANT
- Keep all work on cloudflare-deployment.
- Do not replace cloudflare/src/index.js with this module.
- Do not remove or alter existing auth, blog, comment moderation, or health routes.
- Do not run D1 migrations. The module uses tables and columns present in cloudflare/migrations/0001_initial_schema.sql and 0002_auth_support.sql.
- The AI insight response is a computed summary (configured:false), matching the frontend's existing fallback indicator. It does not call an external AI provider.

WORKER INTEGRATION
1. Add the import shown in WORKER-INTEGRATION.txt near the other imports.
2. Add the two GET route branches shown there before the existing blog-comment route branch.
3. Save and commit on cloudflare-deployment.
4. Let Cloudflare Pages/Workers staging deploy complete.
5. Test /api/super-admin/dashboard?granularity=monthly while signed in as Super Admin. Do not test by opening the endpoint in a logged-out tab; it requires the bearer token.

SCHEMA REVIEW
The SQL references were checked against the current branch's migration:
companies, assets, users, payments, subscriptions, subscription_plans,
assignments, audit_logs, platform_settings, and auth_sessions.
No new tables or columns are introduced.
