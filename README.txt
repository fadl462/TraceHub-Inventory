TRACEHUB WEEKLY BLOG PUBLISHING PATCH

Purpose
- Keep the first four launch articles published, including the 10 August 2026 anchor article.
- Unpublish later article groups and reschedule them one group per week.
- First scheduled release: 14 December 2026 at 06:00 GMT (UTC).
- Each subsequent article group is scheduled exactly seven days later at 06:00 GMT.
- English, French and Spanish rows sharing a slug publish together.

Files
- cloudflare/src/index.js: adds a scheduled handler that publishes only due articles at 06:00 UTC.
- cloudflare/wrangler.toml: retains the existing 02:00 cron and adds 06:00 UTC.
- cloudflare/migrations/0017_reschedule_blog_posts_weekly.sql: unpublishes and reschedules articles after the first four.

IMPORTANT
1. Apply ONLY to the staging branch and staging D1 database.
2. Back up staging D1 before applying migration 0017. The migration intentionally changes publication status and dates for 61 article groups (all available locales).
3. Upload these files to cloudflare-deployment, commit, then deploy staging.
4. Apply migration 0017 to tracehub-staging-db only. Do not run it against production.
5. Verify /blog in English, French and Spanish. Confirm the first four launch posts remain visible and later posts are unpublished until their weekly date.
6. Verify Worker cron trigger logs at 06:00 UTC. The existing 02:00 trigger does not publish anything.

The SQL preserves article titles, bodies, excerpts, images and IDs. It changes only isPublished, publishedAt and updatedAt for the rescheduled posts. It is idempotent with respect to publication status and dates.

No database has been changed and no deployment has been performed by preparing this patch.
