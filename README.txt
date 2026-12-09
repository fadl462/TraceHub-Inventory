TRACEHUB COMMENT MODERATION COMPLETION PATCH
Target branch: cloudflare-deployment

This package addresses the three agreed items:
1. Verify the account is still active and still has role super_admin on every moderation API request.
2. Record approve, reject and delete actions in the existing audit_logs table.
3. Replace the fixed 300-row list with server-side pagination (25 per page, API allows up to 100).

FILES
- WORKER-REPLACEMENT.txt: Replace ONLY the existing handleAdminBlogComments function in cloudflare/src/index.js with the supplied function. Do not replace the whole Worker.
- frontend/src/pages/superadmin/BlogComments.jsx: Replace this exact file with the supplied version.

NO MIGRATION
The existing audit_logs schema already includes id, companyId, userId, action, entityType, entityId, ipAddress, userAgent, before, after and createdAt. No D1 schema change is required.

AUDIT BEHAVIOUR
- Actions recorded: blog_comment.approved, blog_comment.rejected, blog_comment.deleted.
- The audit row and comment mutation are sent together using D1 batch.
- The record includes the acting Super Admin ID, comment ID, prior moderation status, resulting status (where applicable), request IP and user-agent.
- The comment body and author email are deliberately not copied into audit metadata.

PAGINATION
- Default page size: 25.
- UI supports Previous/Next.
- API accepts status=pending|approved|rejected|all, page, pageSize.
- Existing comments response property remains `comments`; metadata is added.

DEPLOYMENT
1. Keep the work on cloudflare-deployment.
2. Replace only the function and frontend file identified above.
3. Commit both files.
4. Allow staging deployment to complete.
5. Test pending/approve/reject/restore/delete and page navigation.
6. Check the existing Super Admin Audit Log page for the new BlogComment actions.

No production deployment or D1 migration is part of this patch.
