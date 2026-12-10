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
