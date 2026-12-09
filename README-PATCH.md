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
