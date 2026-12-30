# Automated GitHub Repository Synchronization Setup

This portfolio automatically synchronizes public GitHub repositories so newly created, updated, or deleted repositories appear in the **Projects** section without manual code edits.

## How Synchronization Works

1. **Production Backend (`api/github-repos.mjs` + `lib/github-sync.mjs`)**
   - Deployed automatically on Vercel as Node.js Serverless Functions (zero npm dependencies).
   - Fetches all public repositories and user profile metrics via the GitHub REST API, enriches language breakdowns, and uses `ETag` (`If-None-Match`) conditional requests to avoid consuming rate limits when nothing has changed.
   - Falls back to stale cached data if GitHub rate limits are reached.

2. **GitHub Webhook Endpoint (`api/github-webhook.mjs`)**
   - Accepts `POST /api/github-webhook` events (`ping`, `repository`, `push`, `release`).
   - Verifies `X-Hub-Signature-256` HMAC-SHA256 signatures using `GITHUB_WEBHOOK_SECRET`.
   - Invalidates server sync cache, re-syncs repository metadata immediately, and optionally triggers `VERCEL_DEPLOY_HOOK_URL`.

3. **Frontend Live Sync & Polling (`js/app.js`)**
   - Calls `/api/github-repos` when hosted on Vercel or `vercel dev`, and transparently falls back to direct public GitHub REST API requests when served from a plain static server (`python -m http.server`, `npx serve .`, or GitHub Pages).
   - Polls automatically every **60 seconds** while the browser tab is visible, revalidates on tab focus when stale, and provides a manual **Refresh** button.
   - Preserves curated metadata in `js/projects-data.js` (thumbnails, case studies, `manualOnly: true` featured entries) while dynamically adding new GitHub repos, updating descriptions/languages/live URLs, and removing deleted GitHub repos.

---

## Environment Variables (Vercel Project Settings)

Configure these in **Vercel Dashboard → Project → Settings → Environment Variables** (never expose tokens in frontend JS):

| Variable | Required | Description |
| --- | --- | --- |
| `GITHUB_USERNAME` | Optional | GitHub username to sync (defaults to `suryatejayadav8`). |
| `GITHUB_TOKEN` | Recommended | Fine-grained or classic GitHub Personal Access Token with read-only public repository scope (`public_repo` / `Metadata: Read-only`). Raises GitHub API rate limit from `60/hr` to `5,000/hr` and enables full multi-language breakdown per repository. |
| `GITHUB_WEBHOOK_SECRET` | Required for Webhooks | Random high-entropy secret string (e.g., generated via `openssl rand -hex 32`) used to verify GitHub's `X-Hub-Signature-256` header on `POST /api/github-webhook`. |
| `VERCEL_DEPLOY_HOOK_URL` | Optional | A Vercel Deploy Hook HTTPS URL if you also want webhook events to trigger an automatic Vercel deployment/edge cache purge. |

---

## GitHub Webhook Configuration

To receive instant push/repository notifications on GitHub:

1. Open your repository (or GitHub Organization/Account webhook settings):
   **Settings → Webhooks → Add webhook**
2. Set the fields:
   - **Payload URL:** `https://suryateja-portfolio-mu.vercel.app/api/github-webhook` (replace with your production domain)
   - **Content type:** `application/json`
   - **Secret:** The exact value of `GITHUB_WEBHOOK_SECRET` set in Vercel
   - **SSL verification:** Enable SSL verification
3. Under **Which events would you like to trigger this webhook?**, choose **Let me select individual events** and check:
   - `Repositories` (repository created, deleted, edited, archived, publicized/privatized, renamed)
   - `Pushes` (branch pushes that update timestamps/languages)
   - `Releases` (optional)
4. Click **Add webhook** and verify the initial `ping` delivery returns HTTP `200`.

> **Note:** GitHub repository-level webhooks fire for events within that repository. For **account-wide** new repository creation/deletion notifications without configuring a webhook on each new repository, either:
> - Configure a GitHub Organization webhook (if using an org), **or**
> - Rely on the built-in `/api/github-repos` ETag sync + 60-second frontend polling & manual Refresh button, which detects newly created and deleted personal repositories automatically.

---

## Local Development & Verification

- **With Vercel Serverless Functions (recommended):**
  ```bash
  vercel dev
  ```
- **Static local server (uses direct GitHub REST API fallback):**
  ```bash
  python -m http.server 8080
  ```
- **Run automated backend sync & webhook tests:**
  ```bash
  node --test tests/github-sync.test.mjs
  ```

## Supporting Manually Featured Non-GitHub Projects

To add a manually featured project in `js/projects-data.js` that should remain displayed even if it is not backed by a GitHub repository, include `manualOnly: true` on that project object.
