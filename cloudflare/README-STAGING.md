# TraceHub Cloudflare staging foundation

This folder is a staging foundation, not a completed migration of the Express API.

## Build the authoritative D1 schema without a local shell

The repository workflow `.github/workflows/d1-schema-build.yml` installs the backend
lockfile dependencies on a GitHub-hosted runner, runs the existing Sequelize schema
exporter, and publishes `cloudflare/migrations/0001_initial_schema.sql` as the
`tracehub-d1-schema` workflow artifact. Run it from GitHub Actions using **Run workflow**
on the `cloudflare-deployment` branch. Do not apply the artifact until it has been
reviewed.

## Staging configuration still required

1. Create the staging D1 database in Cloudflare and replace the placeholder
   `database_id` in `wrangler.toml` with its real ID.
2. Set Worker secrets `JWT_SECRET` and `RESEND_API_KEY`.
3. Set non-secret Worker vars `EMAIL_FROM`, `CLIENT_URL`, and `ALLOWED_ORIGINS`
   to the actual sender and frontend origin(s).
4. Review both SQL migrations and apply them to the staging D1 database only.

## Current scope

The Worker currently exposes health checks and the `/api/auth/*` routes in
`src/routes/auth.js`. The D1 schema exporter is the authoritative source for the
existing Sequelize business tables. `0002_auth_support.sql` adds Worker-specific
session and rate-limit tables. Other Express API route groups have not yet been
ported and must not be treated as available on this Worker.
