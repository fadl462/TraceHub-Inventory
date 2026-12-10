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
