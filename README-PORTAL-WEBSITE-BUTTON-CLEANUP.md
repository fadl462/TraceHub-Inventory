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
