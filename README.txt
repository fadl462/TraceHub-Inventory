TraceHub Inventory — refresh/deep-link fix

File: frontend/public/_redirects

What it does:
- Adds the Cloudflare Pages SPA fallback so refreshing a nested URL (for example /assets, /admin/blog, or /blog/article-slug) serves the React app instead of a host-level 404 or fallback redirect.
- Keeps the requested URL/path intact; React Router can render the same page after reload.
- Does not change database data, authentication rules, page content, or API behavior.

Apply on the cloudflare-deployment branch:
1. Upload frontend/public/_redirects (create the file if needed) to the repository.
2. Commit the change to cloudflare-deployment.
3. Allow the existing staging Pages build/deployment to complete.
4. Test by opening a nested page, refreshing it, and confirming the address bar and page remain on that route.

This patch is for the Cloudflare Pages frontend only. It does not deploy anything or change production.
