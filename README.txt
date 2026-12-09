TRACEHUB BLOG PUBLICATION PATCH

Target branch: cloudflare-deployment
New migration: cloudflare/migrations/0015_publish_scheduled_blog_articles.sql

WHAT THIS DOES
- Uses the three existing backend seed sources (English, French and Spanish).
- Publishes all 56 articles per language scheduled on or before 9 December 2026 (168 language-specific rows total).
- Preserves the original article titles, excerpts, HTML bodies, cover image paths, authors and scheduled publication timestamps.
- For rows already in D1, changes only isPublished to 1; it does not overwrite content edited in the admin portal.
- Inserts missing due rows only when the slug+locale variant does not already exist.
- Leaves the nine future publication dates (12–30 December 2026) unpublished.
- Does not touch blog comments, users, assets, subscriptions or other data.

VALIDATION
The SQL was executed twice against a local SQLite table matching the blog_posts schema in migration 0001. Both executions completed; the result remained 168 published rows. This is a local schema/syntax check, not a live Cloudflare D1 execution.

APPLY
1. Add this single SQL file to cloudflare/migrations/ on the cloudflare-deployment branch.
2. Commit it.
3. Apply the new D1 migration to the STAGING database only, using the Cloudflare dashboard's D1 migration workflow or your established staging deployment process.
4. Check /blog in English, French and Spanish.

Do not rerun old migrations manually and do not deploy to production as part of this patch. No live database has been changed by preparing this ZIP.
