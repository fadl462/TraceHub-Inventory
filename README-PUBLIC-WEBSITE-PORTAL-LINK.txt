TRACEHUB — PORTAL TO PUBLIC WEBSITE LINK

Files updated:
- frontend/src/layouts/SuperAdminLayout.jsx
- frontend/src/layouts/DashboardLayout.jsx

What changed:
- Added a clearly labelled “Visit Public Website” link near the bottom of both the Super Admin and company portal sidebars.
- The link opens the public homepage at / in a new browser tab, so the user’s portal session remains open.
- The TraceHub logo keeps its existing behaviour: Super Admin logo -> /admin; company portal logo -> /dashboard.
- On mobile, choosing the link also closes the sidebar drawer.

Deployment:
Extract these files into the repository root, replacing the matching files, then commit and deploy the cloudflare-deployment branch. No database migration or Worker change is required.
