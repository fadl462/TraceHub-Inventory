-- TraceHub blog cover refresh, batch 03. Safe to re-run.
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-recalibrate-depreciation-assumptions.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'recalibrate-depreciation-assumptions' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-technician-shortage-institutional-knowledge.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'technician-shortage-institutional-knowledge' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-company-admin-vs-manager.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'company-admin-vs-manager' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-photos-cheapest-insurance-policy.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'photos-cheapest-insurance-policy' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-what-happens-when-you-archive-an-asset.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'what-happens-when-you-archive-an-asset' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-roi-of-switching-from-excel.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'roi-of-switching-from-excel' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-bulk-filtering-manageable-fleet.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'bulk-filtering-manageable-fleet' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-understanding-failure-probability.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'understanding-failure-probability' AND locale IN ('en','fr','es');
UPDATE blog_posts SET coverImageUrl = '/blog/tracehub-tracking-small-tools.webp', updatedAt = CURRENT_TIMESTAMP WHERE slug = 'tracking-small-tools' AND locale IN ('en','fr','es');
