# Google Drive / Google Sheets Setup for Portfolio Collaboration Form

## Why the Previous Endpoint Failed
Testing the existing Apps Script URL (`AKfycbz01jx_1Ok1MzfdQKw3j2mk7nF8aMfOB3Mw5CC8FIXrIvnVBt6UmHfZM4yAuWUhvNS6/exec`) returned **`HTTP 403 Forbidden`** on both `GET` and `POST`, and the old frontend used `mode: "no-cors"`, which masked the `403` error and showed a false success message.

## Setup Steps (5 Minutes)
1. Open [Google Apps Script](https://script.google.com/) signed in with your Google account (`suraytejayadav8888@gmail.com` or your Google Drive account).
2. Open your existing portfolio script project (or click **New project**).
3. Replace the contents of `Code.gs` with [`Code.gs`](./Code.gs) from this folder and save (`Ctrl + S`).
4. *(Optional)* If you already created a spreadsheet named **`Portfolio Collaboration Submissions`** in Google Drive, open it, copy its ID from the URL (`https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`), and add it in Apps Script under **Project Settings → Script Properties → Add script property**:
   - Property: `SPREADSHEET_ID`
   - Value: `<your-spreadsheet-id>`
   *(If omitted, `Code.gs` automatically finds or creates `Portfolio Collaboration Submissions` in your Google Drive and saves its ID into Script Properties.)*
5. Click **Deploy → New deployment** (or **Manage deployments → Edit → New version** if updating the existing script):
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone** *(required so portfolio visitors can submit without logging into Google; the spreadsheet itself stays private in your Drive)*
6. Authorize the requested Google Sheets & Google Drive permissions when prompted.
7. Copy the Web App URL (`https://script.google.com/macros/s/.../exec`):
   - If you created a **new** Apps Script project (different URL from `AKfycbz01jx_...`), update `GOOGLE_SCRIPT_URL` in `js/app.js` and push to GitHub.
   - If you updated the **existing** deployment in-place with a new version and `Anyone` access, `js/app.js` already points to it and starts working immediately.
