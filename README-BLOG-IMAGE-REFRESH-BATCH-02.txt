TRACEHUB BLOG VISUAL REFRESH — BATCH 02

Scope
- Nine article topics, shared across English, French and Spanish (27 seed references).
- Nine article-specific WebP cover images.
- Visual direction: professional, realistic industrial asset-management scenes in TraceHub's blue palette.
- Representation: intentionally mixed workforce, including Black and White professionals and mixed teams. This reflects a global product audience without making ethnicity the subject of the imagery.

Articles covered
1. Warranty Tracking
2. The Five-Minute Weekly Habit
3. Generator Shortage / Failure Warnings
4. Equipment That Still Runs but Is Expensive
5. Location Structure
6. Insurance After Equipment Loss
7. Used-Equipment Documentation
8. Custom Fields
9. Reserved vs Available Status

Files
- frontend/public/blog/*.webp — nine new covers
- backend/src/seed/blogPosts.js — English seed references
- backend/src/seed/blogPosts.fr.js — French seed references
- backend/src/seed/blogPosts.es.js — Spanish seed references
- cloudflare/migrations/0020_refresh_blog_cover_images_batch_02.sql — D1 updates

DEPENDENCY
Apply Blog Visual Refresh Batch 01 first. This batch's seed files retain Batch 01's image references and add Batch 02's references. It assumes migration 0019 from Batch 01 has been applied before migration 0020.

Installation
1. Extract the ZIP at the repository root, preserving folder paths.
2. Commit the changed files to cloudflare-deployment.
3. Deploy to the staging Pages/Worker environment as appropriate for your existing workflow.
4. Apply migration 0020 to the STAGING D1 database only, after migration 0019.
5. Check all nine articles in the blog listing and individual article pages in EN, FR and ES.

Safety
- This patch does not execute SQL or deploy anything.
- Do not run migration 0020 against production until staging verification is complete.
- No database rows are inserted or deleted; only coverImageUrl and updatedAt are updated.
