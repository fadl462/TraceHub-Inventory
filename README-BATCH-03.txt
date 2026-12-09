TRACEHUB BLOG VISUAL REFRESH — BATCH 03

Scope
- 9 article cover images, shared across English, French and Spanish (27 language records).
- Images are professional, blue-toned workplace scenes with a mix of Black, White and mixed teams.
- Existing three launch articles and earlier batches are not changed.

Articles covered
- recalibrate-depreciation-assumptions
- technician-shortage-institutional-knowledge
- company-admin-vs-manager
- photos-cheapest-insurance-policy
- what-happens-when-you-archive-an-asset
- roi-of-switching-from-excel
- bulk-filtering-manageable-fleet
- understanding-failure-probability
- tracking-small-tools

Files included
- frontend/public/blog/: 9 new WebP cover images
- backend/src/seed/blogPosts.js, blogPosts.fr.js, blogPosts.es.js: updated coverImageUrl values
- cloudflare/migrations/0021_refresh_blog_cover_images_batch_03.sql: updates existing D1 rows

Installation
1. Ensure Batch 01 and Batch 02 are already committed and their migrations have completed successfully.
2. Extract this ZIP at the repository root, preserving folders, and upload/replace the included files on cloudflare-deployment.
3. Commit the changes.
4. Let the staging Worker build run. The configured deploy command applies pending D1 migrations before deploying the Worker.
5. Confirm migration 0021 succeeds, then inspect the nine article cards and article pages in all three locales.

Important
- This patch adds migration 0021; do not rename it.
- The migration is idempotent and updates existing blog_posts rows by slug and locale.
- No database has been changed by preparing this ZIP. No deployment has been performed.
