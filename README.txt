TRACEHUB SUPER ADMIN DASHBOARD API PATCH

Target branch: cloudflare-deployment
Target file: cloudflare/src/index.js

This patch adds the two API routes required by the existing AdminOverview.jsx:
- GET /api/super-admin/dashboard?granularity=daily|weekly|monthly
- GET /api/super-admin/ai-insights

Apply:
1. Open cloudflare/src/index.js in GitHub on cloudflare-deployment.
2. Insert the helper functions from superadmin-dashboard-api.patch.js immediately before `export default {`.
3. Add the two routing branches shown at the bottom of that patch inside the fetch() if/else chain, before the existing `/api/admin/blog-comments` branch.
4. Commit only to cloudflare-deployment.
5. Test the staging Worker by signing in as Super Admin and opening /admin.

Do not replace the Worker with the patch file. Preserve all existing blog, moderation, authentication and health routes.
No migration, D1 data change, or production deployment is required.
