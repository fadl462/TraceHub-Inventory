-- Synchronise the public blog cover-image references in Cloudflare D1.
-- The Worker serves coverImageUrl from D1; changing seed files alone does not
-- update existing D1 rows. These assets are shipped in frontend/public/blog/.
UPDATE blog_posts
SET coverImageUrl = '/blog/ai-decision-workflow.png',
    updatedAt = CURRENT_TIMESTAMP
WHERE slug = 'ai-shift-recording-to-decision-making'
  AND locale IN ('en', 'fr', 'es');

UPDATE blog_posts
SET coverImageUrl = '/blog/audit-qr-warehouse.png',
    updatedAt = CURRENT_TIMESTAMP
WHERE slug = 'running-a-physical-asset-audit'
  AND locale IN ('en', 'fr', 'es');

UPDATE blog_posts
SET coverImageUrl = '/blog/multi-site-asset-operations.png',
    updatedAt = CURRENT_TIMESTAMP
WHERE slug = 'multi-location-operations'
  AND locale IN ('en', 'fr', 'es');
