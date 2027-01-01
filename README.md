# MilkStock Intelligence — From workbook to dashboard

This guide explains the website from the beginning. Start with sections 1–4 if you are presenting the dashboard. Start with sections 5–8 if you are maintaining it.

**Website** — https://milkstock-analysis.justmej.workers.dev/

**Scope** — This guide describes the project code and the local workbook inspected for this guide, `milk_data-approved.xlsx`. Google Drive can contain a newer version. The live deployment can also lag behind the repository, so use the dashboard’s **Modified** time and Cloudflare’s deployment history when checking a change. The example figures below come from the local workbook, not a live signed-in browser test.

## 1. What MilkStock does

MilkStock turns a milk stock register into reports that answer five questions.

| Page | Question |
|---|---|
| Data Quality | Is the register ready to use? |
| Descriptive | What was purchased and issued, and what were the usual amounts? |
| Diagnostic | Which days or changes deserve a closer look? |
| Predictive | What quantities might be needed in the next 7 or 30 days? |
| Prescriptive | What should we consider doing next? |

Three people can be involved. A **source file editor** updates the register in Excel or Drive. An **approved viewer** opens reports and uses the results. An **administrator** has the same report access and can grant, review, or remove access. One person can fill more than one role.

Keep the official register in Drive. The website reads a copy and calculates reports in the browser. Approving viewers in MilkStock gives report access. Drive editing permission is managed separately in Google Drive.

## 2. The workbook and what each column means

The inspected workbook has a **Stock Register** sheet with 220 rows and a **Summary** sheet. Use **Stock Register** for transaction analysis because it contains the dates and individual movements. The Summary sheet contains Metric and Count columns. Treat it as a reference rather than combining it with the detailed movements.

| Column | Meaning | How MilkStock uses it |
|---|---|---|
| Date | Date of the transaction | Exact-date and range filters, daily totals, trends |
| PARTICULARS | Description of the transaction | Category filters and grouping |
| Bill No. | Reference attached to the transaction | Trace a line back to its source. Bill numbers are identifiers and are unsuitable for averages or totals. |
| Receipt | Quantity coming in | The workbook’s values used for the purchased total |
| Issue | Quantity going out | Values used for the issued total |
| Balance | Running balance recorded in the source | Useful for checking source entries. Adding balance entries across rows would overstate stock, so the report excludes it from selectable measures. |
| Unit | How quantities are measured, such as liters | The selected unit keeps unlike units separate |
| Remarks | Notes about entries or exceptions | Helps explain rows that need a closer look |

### Purchase and issue categories in this workbook

| Category in PARTICULARS | Rows | How to explain it |
|---|---:|---|
| Purchase | 109 | Ordinary purchase entries. Read the quantity from Receipt. |
| Purchase (Milk Food) | 1 | A separately labeled purchase category. Keep the label as written and inspect the row before giving it a business interpretation. |
| Issue to kitchen | 110 | Milk recorded as going to the kitchen. Read the quantity from Issue. A row records an issue event and does not independently prove final consumption. |

A category row count and a count of usable numeric quantities answer different questions. In this copy, there are **109 usable liter values** in Receipt and **109** in Issue. Check the source entry when a labeled transaction has an empty amount or a unit that differs from the one selected.

MilkStock also supports a worksheet where one column holds Quantity and another holds transaction type. In that layout the names of the transaction types determine whether quantities are treated as incoming or outgoing. The Stock Register in this example uses separate Receipt and Issue columns.

### Example figures from the inspected Stock Register

| Measure | Total | Average per entry | Lowest entry | Highest entry |
|---|---:|---:|---:|---:|
| Purchased | 3,733 L | 34.25 L | 10 L | 50 L |
| Issued | 3,727 L | 34.19 L | 10 L | 50 L |

Purchases were **6 L higher than issues** in this copy. That is the difference between the recorded totals. An actual closing stock figure needs a reliable opening balance and any other adjustments, such as spoilage or corrections.

**Average per entry** divides the total by the number of valid numeric entries. **Average per recorded day** first totals all entries on each date, then averages those daily totals. Two entries of 10 L and 30 L on Monday plus an entry of 20 L on Tuesday give an average of 20 L per entry and 30 L per recorded day. Missing amounts are excluded. A blank cell should be checked in the source before anyone treats it as zero.

## 3. How to use each screen

### Sign-in and themes

- **View reports** opens Google sign-in for an approved viewer. Use the Google account that was granted access.
- **Request access** lets a new viewer sign in with Google and submit a request. Their access remains pending until the administrator reviews it.
- **Manage access** is the administrator entry point. Admins can switch back to reports and use the same analytics as viewers.
- **Light / Dark** changes the website colors. The browser remembers the theme preference. A theme preference contains no login token.
- Refresh normally restores sign-in with secure cookies. **Sign out** ends the session. Clearing cookies or reaching the browser session limit also requires another sign-in.

### Manage access

1. Verify a pending email against the company’s records before selecting **Approve**. Choose **Deny** when access should be refused.
2. Use **Grant access by email** to approve someone ahead of time. They can go straight to **View reports** once you submit the exact Google email.
3. Use **Remove access** to block future downloads. The panel keeps a revoked status so a previously approved account stays blocked. Use **Grant access by email** to restore access when appropriate.
4. Refresh the panel to check new requests and recent activity. Requests appear here without a separate email notification.
5. **Online** means the website saw an authorized workbook request in the last two minutes. This is an estimate based on requests. **Last report delivery** records the last time the server prepared workbook data for that email. Neither figure establishes which chart a person read.

Admin privileges come from the Worker’s `ADMINS` setting. Granting report access by email creates a viewer permission.

### Data Quality

Choose the worksheet and confirm the row containing the column names. The page shows the number of rows and columns, the detected data types, missing or unusual values, repeated records, and a preview of the cleaned data. It also provides data and issue exports where available.

Use this page before presenting. Check that dates are recognized, quantity columns are numeric, and the units match the source. The default date interpretation is day/month/year. If a source uses month/day/year, choose the matching setting where offered. A flagged duplicate can describe either a repeated entry or a legitimate separate transaction with identical details. Verify it in the workbook before fixing it.

### Descriptive — what happened

1. Choose **All dates** for the full register, or pick a date from the **Report date** dropdown. Dates come from the workbook.
2. Review **Purchased**, **Issued**, the difference, and **Days with activity**. A date with both purchases and issues counts once.
3. Read the trend chart and the **Purchase and issue statistics** table. The table shows entry counts, averages, lowest values, and highest values. The chart can group values by day, week, month, or year. An exact date is grouped by day.
4. Open **More report options** for worksheet, measure, unit, date range, and category controls. A Purchase filter typically makes Receipt available. An Issue filter makes Issue available. The measures and units are based on the filtered rows. An empty result means the selection needs adjusting.
5. Use **Clear filters** to return to the wider view. An exact date replaces the date range. Use **More report details** for the trend, extreme days, grouped results, and detailed statistics. If a single date is selected, **View source entries for this date** helps trace totals back to rows.
6. Use **Print / Save PDF** from the browser after checking the displayed date and unit. Review the print preview before sharing.

Start a presentation with the period and unit, then the purchased and issued totals, then one observation that matters to the audience. Explain a difference as recorded movement during the period. Use the charts to show when it happened, then verify causes separately.

### Diagnostic — what deserves investigation

This page compares weekdays, recent weekly changes, and days with unusually high or low amounts. When both purchase and issue amounts are available, it compares quantities on matching dates and offers details for the dates that differ.

The page identifies patterns worth checking. Ask whether an operating schedule, deliveries, attendance, or recording practices changed on those dates. A correlation describes how recorded amounts moved together. Two series can move together for several reasons, so confirm the explanation in the underlying records.

### Predictive — what might happen next

The forecast uses daily quantities for the selected measure and unit. It fits a straight trend using the dated observations and estimates the next 7 and 30 calendar days after the last date in the data. It requires at least three recorded dates. Missing days are not inserted as zero observations. The chart also shows recent averages and a range based on variation around the fitted line.

Forecasts are planning estimates. If the register ends in July, the forecast begins after the final recorded July date. Update the file before relying on it for current decisions. A single-date filter cannot support the forecast. Check holidays and any known demand or supply changes separately.

### Prescriptive — what action to consider

The planning section uses recent recorded activity to suggest actions. Where stock planning is available, enter stock from a physical count and choose how many days to cover. The estimate uses recent issue amounts and subtracts the stock you enter. The demand slider shows how changing demand affects the estimate for one day, a week, or a month.

Verify stock, expiry dates, delivery lead time, and orders already placed before making a purchase. The website gives planning figures and leaves ordering to the company.

## 4. Editing Excel and watching the dashboard update

### If you use the Excel app on your computer

1. Set up **Google Drive for desktop** and sign in using a Google account that can edit the workbook.
2. In Windows File Explorer, open **Google Drive** and locate the same workbook the website reads.
3. Open that workbook in Excel and press **Ctrl + S** after editing.
4. Wait until Drive finishes syncing. Keep the dashboard open. It checks for changes about every 30 seconds between completed requests.
5. Check the dashboard’s **Modified** and **Checked** times. To verify a change to one row, select its date in Descriptive and open the source entries.

An Excel file that you uploaded from Downloads can still exist as a separate local copy. Saving that separate file does not update Drive. To apply existing edits while keeping the website connected to the same file, use **Manage versions → Upload new version** on the existing Drive file. A second upload or conversion can create a different file ID. Switching the dashboard to a different file requires changing the Worker’s configuration.

### What happens behind the scenes

1. The browser asks the Worker for the workbook and identifies the version it already has.
2. The Worker validates the user’s session and checks current access. It uses the Google service account to request metadata for the configured Drive file.
3. If the workbook version matches, the Worker returns **204** and the report keeps its current data. If Drive reports a new version, the Worker downloads the file. When Drive provides an Excel or CSV SHA-256 checksum, the Worker checks that the bytes match before delivering the update.
4. The browser reads the workbook, builds a new dataset, and recalculates the figures and charts. A temporary failure is retried. A report can retain its previous data during a retry, so check the sync status before quoting a recently edited figure.
5. After access has been confirmed, a refresh can restore the previous report from browser tab storage while the live check runs. Signing out clears the saved report for that tab. The system polls while the page is open. Drive processing, browser background throttling, and connection speed can add delay.

## 5. How Google, Cloudflare, and GitHub fit together

```text
GitHub code -> Cloudflare build -> Worker + website files
Browser -> Google sign-in -> Worker -> D1 session and permission checks
Excel save -> Google Drive -> Worker checks file version -> browser recalculates reports
Worker -> D1 records access requests, report deliveries, and recent activity
```

| Part | Job |
|---|---|
| React and TypeScript | Render the screens and manage filters |
| Vite | Build the browser application into the dist folder |
| SheetJS and Papa Parse | Read Excel and CSV data |
| Recharts | Draw charts from calculated report values |
| Cloudflare Worker | Serve the site, enforce access, request the Drive workbook, and write audit records |
| Cloudflare D1 | Store access requests, hashed session tokens, and audit events |
| Google sign-in | Verify who the viewer is |
| Google Drive API | Read the configured workbook using the service account |
| GitHub | Store the code and trigger Cloudflare builds when the project is connected |

Google user sign-in and the Drive service account are separate. User sign-in proves identity. The service account gives the Worker read access to the one workbook shared with it. An approved viewer can open the dashboard without being added as a Drive editor.

### Google authentication from start to finish

1. The sign-in page loads Google Identity Services using the public web client ID in `google-client.json`. Google checks that the website origin is allowed for that client. The viewer chooses a Google account.
2. Google returns a signed ID token to the browser. The browser sends it to `POST /api/session` over HTTPS. The Worker checks the request origin and verifies the token signature against Google's public keys. It checks the issuer, intended client ID, expiry, and verified email claim.
3. The Worker uses the verified email to create a website session. It generates random access and refresh tokens and stores only their hashes in D1. It sets the tokens as Secure, HttpOnly, SameSite cookies. JavaScript does not store the tokens in local storage.
4. Identity and permission are checked separately. A successful Google sign-in identifies the viewer. The Worker checks `ADMINS`, the access record in D1, and the starting `VIEWERS` list before sending workbook data. An unapproved viewer can request access and wait for review.
5. When the page reloads or the access token expires, the site checks `GET /api/session`. A valid refresh cookie can renew short-lived access without another Google prompt. Workbook requests still check current permission, including an administrator's decision to remove access.
6. Sign-out sends `DELETE /api/session`. The Worker removes the server-side session and tells the browser to clear both session cookies. The browser also clears that tab's saved report.
7. The Google service account works separately on the server. It exchanges a signed service-account assertion for a Google Drive access token with read-only Drive scope. The Worker then reads the configured workbook. Viewer passwords and Google Drive credentials do not travel through the dashboard application.

If Google sign-in itself fails, check the authorized JavaScript origin and public client ID first. If sign-in works but the reports remain locked, check the viewer's approval status. If an approved account reaches the dashboard but workbook loading fails, check the Drive file ID, sharing permissions, and runtime service-account secret.

### API and database reference

| Request | Purpose |
|---|---|
| POST /api/session | Verify the Google ID token and issue secure cookies |
| GET /api/session | Check the session or renew short-lived access using the refresh cookie |
| DELETE /api/session | Revoke the session and clear its cookies |
| GET /api/access | Check current permission and return the user list for admins |
| POST /api/access | Submit a request or apply an admin access change |
| GET /api/workbook | Check permission and return a changed workbook |

| D1 table | Contents |
|---|---|
| access_requests | Email and its pending, approved, denied, or revoked status |
| viewer_activity | Last authorized workbook request for a viewer |
| deliveries | Timestamp, email, file identifier, and delivered version |
| login_sessions | Hashed refresh token, email, and expiry |
| login_access_tokens | Hashed short-lived access token, related session, and expiry |

Short-lived access cookies last about 15 minutes and are renewed using the long-lived cookie when needed. The refresh cookie has a maximum lifetime of 400 days. The browser stores these as HttpOnly cookies, while D1 stores token hashes. The Worker checks current report permission on requests, so a person can still be signed in while being barred from downloading the workbook.

## 6. Setup and maintenance

- **Google Cloud** — Enable the Drive API. Use a dedicated service account with read access to the workbook. The Google web sign-in client needs the production website as an authorized JavaScript origin. The public client ID is in `google-client.json`.
- **Cloudflare Worker** — The project uses Worker `milkstock-analysis`. The `main` setting in `wrangler.jsonc` points to `worker.js`, which routes API requests. The `ASSETS` binding serves the files in `dist`.
- **D1** — Bind `milkstock-audit` as `AUDIT`. The schema files are `audit.sql`, `access.sql`, and `sessions.sql`. Apply them to the intended database before deploying code that expects those tables.
- **Runtime settings** — `DRIVE_FILE_ID` points to the workbook. `GOOGLE_SERVICE_ACCOUNT` is an encrypted runtime secret containing the credential. `ADMINS` lists administrator emails. `VIEWERS` provides a starting list of approved viewers. A stored approval or revocation takes precedence over that starting viewer list.
- **Build settings** — The connected GitHub branch is `main`. Build with `npm run build` and deploy with `npx wrangler deploy`. Compare the Cloudflare build or deployment details with the GitHub commit when checking a rollout. An Excel save requires only Drive sync. A website code change requires a Cloudflare deployment.
- **Credential handling** — Keep the Google key in encrypted runtime secrets. Keep a local JSON key outside Git and away from screenshots or chats. Rotate exposed keys in Google Cloud and replace the Worker’s secret. Keep the Drive file restricted and share only the required file with the service account.

### Run it locally

Open the project folder in a terminal with Node.js installed.

```powershell
npm ci
npm test
npm run build
npm run dev
```

The local development screen accepts an Excel or CSV file for testing the calculations. Google login, the production session, and the Drive delivery pipeline are separate from that local upload workflow.

### Where the code lives

| File | What to look for |
|---|---|
| src/App.tsx | Page navigation, filters, Google sign-in, admin panel, session restore, and Drive polling |
| src/engine.ts | Workbook parsing, type detection, counts, totals, averages, and purchase/issue calculations |
| src/BusinessReport.tsx | Descriptive, Diagnostic, Predictive, and Prescriptive pages |
| src/business.ts | Daily groupings, month comparisons, and the forecasting calculation |
| src/Insights.tsx | Trend charts and supporting analysis |
| src/style.css | Themes, responsive layout, and print styling |
| worker.js | Worker entry point and routing |
| functions/api/session.js | Session cookies and renewal |
| functions/api/access.js | Requests, approvals, direct grants, and admin lists |
| functions/api/workbook.js | Google authorization, Drive version checks, and delivery audit |
| wrangler.jsonc | Cloudflare project, assets, and database binding |

## 7. Troubleshooting and presentation checklist

| What you see | What to check |
|---|---|
| An Excel save did not appear | Confirm the saved file is the connected Drive copy, wait for Drive sync, then check Modified and the source-entry preview for the edited date. |
| Purchase rows show no Issue value | Purchase rows usually record Receipt. Check which measure is selected and confirm the unit. |
| Forecast is missing after filtering | Select a range with at least three valid dates for the chosen measure. |
| A new user sees pending | Approve their exact signed-in Google email in Manage access, then have them refresh. |
| The admin option is unavailable | Confirm the signed-in Google email matches the Worker’s ADMINS setting. |
| A GitHub change did not reach the site | Check the connected branch, build log, and production deployment in Cloudflare. |
| A filtered total looks different from Excel | Compare date range, worksheet, transaction category, unit, and whether Excel is averaging entries or daily totals. |

Before presenting, check the data quality, select **All dates** or the intended period, confirm the totals and units, test one Purchase and one Issue filter, and open the print preview. Approved browsers receive workbook data and can export or copy it, so keep unrelated sensitive sheets outside the connected workbook.

## 8. Further reading

- [Google Drive for desktop](https://support.google.com/drive/answer/10838124)
- [Edit Microsoft Office files in Google Drive](https://support.google.com/drive/answer/9406611)
- [Google Drive file downloads and exports](https://developers.google.com/workspace/drive/api/guides/manage-downloads)
- [Verify Google sign-in ID tokens](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
- [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Cloudflare D1](https://developers.cloudflare.com/d1/)
