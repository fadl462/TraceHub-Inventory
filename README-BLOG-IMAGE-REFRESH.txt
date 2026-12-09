# TraceHub blog visual refresh — Batch 01

This patch replaces the generic cover artwork for the first nine post-August articles with generated, topic-matched professional imagery. The same image path is used for English, French and Spanish.

## Files
- 3 language seed files: update coverImageUrl for the nine slugs.
- 9 new WebP cover images under frontend/public/blog/.
- D1 migration 0019_refresh_blog_cover_images_batch_01.sql: updates existing D1 rows for all three locales.

## Apply
1. Copy the files into the matching paths in the cloudflare-deployment branch.
2. Commit and deploy the frontend/Worker changes as your normal staging process requires.
3. Apply migration 0019 to the STAGING D1 database. Do not apply to production until staging is verified.
4. Hard-refresh /blog and inspect the nine affected article cards and article pages.

The migration is idempotent. It does not change article text, publication dates, status, or any non-cover fields.

This is Batch 01 of the 61-article refresh; the remaining 52 article covers are not included in this ZIP.
