TRACEHUB BLOG CONTENT UPGRADE — BATCH 02

Articles expanded in this batch:
1. How to Run Your First Physical Asset Audit Without Losing a Week
   slug: running-a-physical-asset-audit
2. Multi-Location Operations: What Changes When Your Equipment Lives in Five Different Places
   slug: multi-location-operations

Scope:
- Updated the English, French and Spanish seed files.
- Added substantial, article-specific sections in each language.
- Added one new professional image per article, shared across all language versions.
- Preserved existing titles, slugs, excerpts, publication dates and publication statuses.
- Did not modify database migrations, Worker code, routes or frontend components.

Install:
- Apply the three seed-file replacements and add both image files to the matching paths
  on the cloudflare-deployment branch.
- Review the existing blog seeding/update mechanism before expecting changed seed content
  to overwrite already-existing D1 article bodies. Do not assume a frontend deployment
  alone updates rows already stored in D1.
- Do not apply to production without separate approval.

This is a content/source patch only. It has not been committed, deployed, or applied to D1.
