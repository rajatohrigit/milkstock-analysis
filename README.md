# MilkStock Intelligence

Production uses one private Google Drive file. Local development with Node 24, npm ci and npm run dev retains manual upload for testing. Run npm test and npm run build before deployment.

## One-time setup for administrators

1. In Google Cloud enable Google Drive API. Create a dedicated service account without project roles or domain-wide delegation. Create a JSON key if company policy permits it. Keep it outside the repository. Rotate it according to company policy. If key creation or sharing is blocked, contact your Workspace administrator before proceeding.
2. In Drive keep General access Restricted. Share only the source file with the service account client_email as Viewer with download allowed. Limit editing to trusted staff. Copy the file ID between /d/ and the next slash in the Drive link. Update the same file in place. A replacement with a different ID requires a configuration change.
3. In Google Auth Platform create a Web application client. Authorize https://milkstock-analysis.justmej.workers.dev as a JavaScript origin. Match the public client ID in google-client.json. The Worker verifies the Google ID token at sign-in and stores a hashed session token in D1. Apply sessions.sql to the existing database before deploying. Sign-out revokes the session. The browser cookie has a 400-day maximum lifetime. Store the service account only in runtime secrets, never in build variables.
4. Open the existing Cloudflare D1 database. Run audit.sql in its SQL console to create the deliveries table if missing. Restrict console access to audit administrators. The AUDIT binding in wrangler.jsonc points to the existing milkstock-audit database. Keep this binding for future deployments.

5. Check the existing Worker under Settings, Variables and Secrets. Preserve existing values and add any missing production variables. Redeploy after changing settings.

| Name | Value |
|---|---|
| VIEWERS | Comma-separated individual approved email addresses, never a group alias |
| DRIVE_FILE_ID | Drive file ID only |
| GOOGLE_SERVICE_ACCOUNT | Encrypted secret containing the full service account JSON with escaped newlines preserved |

Both Google authentication and the individual list are required under this setup. Never use VITE_ for secrets. Only give deployment permissions to trusted maintainers.

6. Run npm test, npm run build and npx wrangler deploy --dry-run. Confirm both AUDIT and ASSETS are listed. Under Workers & Pages open the existing milkstock-analysis Worker, Settings, Build. Connect rajatohrigit/milkstock-analysis with production branch main and repository root, build command npm run build and deploy command npx wrangler deploy. Check the build log for the expected commit. The Worker entry point routes /api/workbook to the existing handler. An assets-only deploy cannot run the API. keep_vars preserves dashboard variables. Include any existing resource bindings in Wrangler configuration before deployment.
7. Verify a signed-out browser is challenged, a nonmember is denied and an approved member sees the workbook. Check /api/workbook directly on every alternate hostname for unauthorized access. Edit a test cell, save, wait for Drive to sync and confirm the report and audit log update. Remove a test viewer, update VIEWERS and confirm access is denied.

## Audit and operating limits

In the D1 console run

    SELECT issued_utc, email, file_id, version FROM deliveries ORDER BY id DESC LIMIT 100;

Each row records an authorized file response prepared for delivery, including reloads and updates. Unchanged polls create no rows. Failed logins are not recorded in D1. Set a retention schedule for emails. The log cannot prove someone read a report. Auditing fails closed if D1 is unavailable.

Every open dashboard checks after 30 seconds between requests. Background browser throttling, network delays and Drive processing can increase latency. No background copy runs while closed. XLSX and CSV are limited to 25 MiB. Native Google Sheets uses XLSX export subject to Google's 10 MB export limit. Check Drive API quotas for larger teams.

Approved browsers receive the entire workbook including hidden sheets and can export or copy data. Publish a sanitized workbook if necessary. Removing access cannot recall downloaded copies. The server uses read-only Drive scope for files the dedicated account can access. Never share additional files with it.
