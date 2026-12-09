TraceHub Super Admin Loading Fix

Replace the matching files in the cloudflare-deployment branch with the files in this ZIP, preserving the folder paths.

Root folder: TraceHub-Inventory-cloudflare-deployment/

What this fixes:
- Registers the missing /api/super-admin/dashboard, /api/super-admin/ai-insights, and /api/super-admin/companies routes in the Cloudflare Worker.
- Adds the D1-backed companies list and company status update handler.
- Makes the Companies page show a useful error or empty state instead of silently rendering an empty table.
- Makes Platform overview show a retryable error instead of spinning forever when its API request fails.

Important:
- No database migration is included or required for this routing/UI fix.
- No database records are changed by this patch.
- This patch does not deploy itself. Commit the files to cloudflare-deployment and confirm the Cloudflare Pages and Worker deployments separately.
- Worker D1 binding should remain DB -> tracehub-staging-db for staging verification.
