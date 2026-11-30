# TraceHub 2FA security fix

This patch closes a login bypass in the Cloudflare Worker authentication flow.

## Previous behavior
The login endpoint returned `requiresTwoFactor` plus a raw `userId`. The 2FA verification endpoint accepted that user ID and a TOTP code without requiring evidence that the password had first been verified.

## Corrected behavior
- Successful password verification for a 2FA-enabled user returns a signed `twoFactorToken` with a five-minute expiry.
- The verification endpoint requires that challenge token plus the TOTP code.
- The server verifies the challenge signature, expiry, purpose and type, then loads the user from the token subject.
- The client must submit `{ "twoFactorToken": "...", "token": "123456" }` to `/api/auth/login/verify-2fa`.

## Files
- `cloudflare/src/auth/auth-service.js`
- `cloudflare/src/routes/auth.js`

Do not deploy until the frontend 2FA client is updated to pass `twoFactorToken` instead of `userId`, and the login/2FA flow is tested in staging.
