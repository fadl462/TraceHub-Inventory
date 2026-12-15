TraceHub Inventory — comment submission payload fix

Target branch: cloudflare-deployment
File to update: frontend/src/pages/BlogPostView.jsx

Purpose:
- Send the existing hidden honeypot field as `website`.
- Send the form start timestamp as `formStartedAt`.
- Show an explicit pending-review confirmation in English, French, or Spanish.
- Reset the honeypot and form timer after a successful submission.

Apply the patch:
1. Open the target file on the cloudflare-deployment branch in GitHub.
2. Find the `client.post` call inside `submitComment`.
3. Replace the success block exactly as shown in patch.diff.
4. Commit to cloudflare-deployment only.

No Worker, migration, database, or production files are changed by this patch.
After commit, allow the Pages preview deployment to finish, then test using:
https://cloudflare-deployment.tracehub-inventory.pages.dev

Expected result:
- A new comment is stored as pending by the staging Worker.
- The public comments list does not show it until a Super Admin approves it.
- The submitter receives a review-pending confirmation.
