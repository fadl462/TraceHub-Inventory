-- TraceHub blog cover refresh, batch 02. Safe to re-run.
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-warranty-tracking-guide.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'warranty-tracking-guide' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-five-minute-weekly-habit.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'five-minute-weekly-habit' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-generator-shortage-2026.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'generator-shortage-2026' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-it-still-runs-expensive-sentence.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'it-still-runs-expensive-sentence' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-setting-up-location-structure.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'setting-up-location-structure' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-talking-to-insurance-adjuster.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'talking-to-insurance-adjuster' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-used-equipment-market-documentation-value.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'used-equipment-market-documentation-value' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-custom-fields-adoption.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'custom-fields-adoption' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-reserved-vs-available-status.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'reserved-vs-available-status' AND locale IN ('en','fr','es');
