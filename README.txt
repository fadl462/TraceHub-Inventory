TraceHub Batch 02 migration correction

Replace the existing file at:
cloudflare/migrations/0020_refresh_blog_cover_images_batch_02.sql

with the corrected file in this ZIP. The original migration contained literal \\n characters between UPDATE statements. They have been replaced with real line breaks.

Commit the replacement to cloudflare-deployment. The existing Cloudflare Workers Build workflow should then retry the pending migration and deploy the Worker if the migration succeeds.

Do not create a new migration number for this correction: migration 0020 failed before it was recorded as applied.
