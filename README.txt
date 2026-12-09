TRACEHUB BLOG WEEKLY SCHEDULE CORRECTION
========================================

This patch corrects the schedule based on the article order in the supplied
TraceHub source ZIP.

Publication rule:
- Preserve the first 3 launch articles as published (1, 2 and 4 August 2026).
- Starting with the fourth article, publish one article group every 7 days.
- Weekly dates through today (9 December 2026) are:
  10 Aug, 17 Aug, 24 Aug, 31 Aug, 7 Sep, 14 Sep, 21 Sep, 28 Sep,
  5 Oct, 12 Oct, 19 Oct, 26 Oct, 2 Nov, 9 Nov, 16 Nov, 23 Nov,
  30 Nov and 7 Dec 2026.
- Next group: 14 December 2026 at 06:00 UTC.
- Remaining groups continue every 7 days; final group: 11 October 2027.
- English, French and Spanish versions of a group share the same date/status.

Result:
- 21 article groups published (including the first 3 launch posts).
- 44 article groups remain unpublished and scheduled for future dates.
- 21 groups x 3 locales = 63 published language rows.
- 44 groups x 3 locales = 132 future language rows.

Files:
1. cloudflare/src/index.js
   Adds a Worker scheduled handler that publishes only rows where isPublished=0
   and publishedAt is at or before the cron execution time.
2. cloudflare/wrangler.toml
   Retains the existing 02:00 UTC cron and adds 06:00 UTC.
3. cloudflare/migrations/0018_correct_blog_weekly_schedule.sql
   Resets publication dates/statuses for the 65 article groups using shared slugs.
   Existing article content is not overwritten.

Install on cloudflare-deployment only:
1. Back up the staging D1 database.
2. Replace the two Cloudflare files and add migration 0018.
3. Commit to the cloudflare-deployment branch.
4. Apply migration 0018 to the staging D1 database only.
5. Deploy the staging Worker and verify the cron trigger is active.
6. Check the public blog in EN, FR and ES; inspect Worker logs after the next
   06:00 UTC run.

Important:
- No database or deployment has been changed by preparing this patch.
- Do not apply this migration to production.
- Migration 0018 intentionally changes publication status and publishedAt for
  these 65 blog article groups. It leaves body/title/excerpt/images untouched.
