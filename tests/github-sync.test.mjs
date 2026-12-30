import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

import { GET as getGithubRepos } from "../api/github-repos.mjs";
import { GET as getWebhookStatus, POST as postGithubWebhook } from "../api/github-webhook.mjs";
import { invalidateGithubSyncCache } from "../lib/github-sync.mjs";

function makeMockResponse(body, { status = 200, headers = {} } = {}) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      ...headers
    }
  });
}

function signWebhookBody(rawBody, secret) {
  return "sha256=" + crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

test("api/github-repos syncs repos, enriches languages, and uses ETag 304 on refresh", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalToken = process.env.GITHUB_TOKEN;
  process.env.GITHUB_TOKEN = "test-secret-token";
  invalidateGithubSyncCache();

  let repoCalls = 0;
  let languageCalls = 0;

  globalThis.fetch = async (url, init = {}) => {
    const urlStr = String(url);
    assert.equal(init.headers?.Authorization, "Bearer test-secret-token");

    if (urlStr.endsWith("/users/suryatejayadav8")) {
      return makeMockResponse(
        {
          login: "suryatejayadav8",
          name: "Surya Teja",
          avatar_url: "https://avatars.githubusercontent.com/u/1?v=4",
          html_url: "https://github.com/suryatejayadav8",
          public_repos: 2,
          followers: 10,
          updated_at: "2026-12-30T10:00:00Z"
        },
        { headers: { etag: '"prof-1"', "x-ratelimit-limit": "5000", "x-ratelimit-remaining": "4999" } }
      );
    }

    if (urlStr.includes("/users/suryatejayadav8/repos")) {
      repoCalls += 1;
      if (repoCalls === 2) {
        assert.equal(init.headers?.["If-None-Match"], '"repos-v1"');
        return new Response(null, {
          status: 304,
          headers: { etag: '"repos-v1"', "x-ratelimit-limit": "5000", "x-ratelimit-remaining": "4999" }
        });
      }
      return makeMockResponse(
        [
          {
            id: 101,
            name: "new-cloud-project",
            full_name: "suryatejayadav8/new-cloud-project",
            description: "Cloud automation service",
            html_url: "https://github.com/suryatejayadav8/new-cloud-project",
            homepage: "cloud-demo.vercel.app",
            language: "Java",
            topics: ["spring-boot", "docker"],
            stargazers_count: 5,
            forks_count: 2,
            watchers_count: 5,
            open_issues_count: 0,
            default_branch: "main",
            archived: false,
            fork: false,
            visibility: "public",
            created_at: "2026-12-28T08:00:00Z",
            updated_at: "2026-12-30T09:00:00Z",
            pushed_at: "2026-12-30T09:00:00Z"
          }
        ],
        { headers: { etag: '"repos-v1"', "x-ratelimit-limit": "5000", "x-ratelimit-remaining": "4998" } }
      );
    }

    if (urlStr.endsWith("/repos/suryatejayadav8/new-cloud-project/languages")) {
      languageCalls += 1;
      return makeMockResponse({ Java: 12000, Dockerfile: 800 });
    }

    throw new Error(`Unexpected fetch URL: ${urlStr}`);
  };

  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = originalToken;
    invalidateGithubSyncCache();
  });

  const res1 = await getGithubRepos(new Request("https://portfolio.test/api/github-repos"));
  assert.equal(res1.status, 200);
  const body1 = await res1.json();
  assert.equal(body1.ok, true);
  assert.equal(body1.source, "github-live");
  assert.equal(body1.repos.length, 1);
  assert.equal(body1.repos[0].name, "new-cloud-project");
  assert.equal(body1.repos[0].homepage, "https://cloud-demo.vercel.app/");
  assert.deepEqual(body1.repos[0].languages, ["Java", "Dockerfile"]);
  assert.equal(languageCalls, 1);

  // Force refresh hits GitHub with If-None-Match and returns 304 cached repos cleanly
  const res2 = await getGithubRepos(new Request("https://portfolio.test/api/github-repos?refresh=1"));
  assert.equal(res2.status, 200);
  const body2 = await res2.json();
  assert.equal(body2.source, "github-304");
  assert.equal(body2.repos.length, 1);
  assert.equal(languageCalls, 1);
});

test("api/github-repos rejects invalid username and falls back on rate limit when cached", async (t) => {
  const originalFetch = globalThis.fetch;
  invalidateGithubSyncCache();

  const badRes = await getGithubRepos(
    new Request("https://portfolio.test/api/github-repos?username=bad/user")
  );
  assert.equal(badRes.status, 400);

  let mode = "ok";
  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (mode === "rate-limit") {
      return makeMockResponse(
        { message: "API rate limit exceeded" },
        { status: 403, headers: { "x-ratelimit-remaining": "0" } }
      );
    }
    if (urlStr.endsWith("/users/suryatejayadav8")) {
      return makeMockResponse({ login: "suryatejayadav8", public_repos: 1 });
    }
    if (urlStr.includes("/repos")) {
      return makeMockResponse([
        {
          id: 1,
          name: "demo-repo",
          full_name: "suryatejayadav8/demo-repo",
          description: "Demo",
          html_url: "https://github.com/suryatejayadav8/demo-repo",
          language: "Python",
          topics: [],
          visibility: "public",
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-10T00:00:00Z",
          pushed_at: "2026-12-10T00:00:00Z"
        }
      ]);
    }
    return makeMockResponse({ Python: 1000 });
  };

  t.after(() => {
    globalThis.fetch = originalFetch;
    invalidateGithubSyncCache();
  });

  const warmRes = await getGithubRepos(new Request("https://portfolio.test/api/github-repos"));
  assert.equal(warmRes.status, 200);

  mode = "rate-limit";
  const fallbackRes = await getGithubRepos(
    new Request("https://portfolio.test/api/github-repos?refresh=1")
  );
  assert.equal(fallbackRes.status, 200);
  const fallbackBody = await fallbackRes.json();
  assert.equal(fallbackBody.stale, true);
  assert.equal(fallbackBody.source, "stale-cache");
  assert.equal(fallbackBody.repos.length, 1);
});

test("api/github-webhook verifies HMAC signature and invalidates/re-syncs on repository events", async (t) => {
  const originalFetch = globalThis.fetch;
  const originalSecret = process.env.GITHUB_WEBHOOK_SECRET;
  delete process.env.GITHUB_WEBHOOK_SECRET;
  invalidateGithubSyncCache();

  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalSecret === undefined) delete process.env.GITHUB_WEBHOOK_SECRET;
    else process.env.GITHUB_WEBHOOK_SECRET = originalSecret;
    invalidateGithubSyncCache();
  });

  const unconfiguredRes = await postGithubWebhook(
    new Request("https://portfolio.test/api/github-webhook", { method: "POST", body: "{}" })
  );
  assert.equal(unconfiguredRes.status, 503);

  process.env.GITHUB_WEBHOOK_SECRET = "super-webhook-secret";

  const badSigRes = await postGithubWebhook(
    new Request("https://portfolio.test/api/github-webhook", {
      method: "POST",
      headers: {
        "x-github-event": "repository",
        "x-hub-signature-256": "sha256=deadbeef"
      },
      body: JSON.stringify({ action: "created" })
    })
  );
  assert.equal(badSigRes.status, 401);

  const pingBody = JSON.stringify({ zen: "Keep it logically awesome." });
  const pingRes = await postGithubWebhook(
    new Request("https://portfolio.test/api/github-webhook", {
      method: "POST",
      headers: {
        "x-github-event": "ping",
        "x-github-delivery": "deliv-1",
        "x-hub-signature-256": signWebhookBody(pingBody, "super-webhook-secret")
      },
      body: pingBody
    })
  );
  assert.equal(pingRes.status, 200);
  const pingJson = await pingRes.json();
  assert.equal(pingJson.event, "ping");

  globalThis.fetch = async (url) => {
    const urlStr = String(url);
    if (urlStr.endsWith("/users/suryatejayadav8")) {
      return makeMockResponse({ login: "suryatejayadav8", public_repos: 1 });
    }
    if (urlStr.includes("/repos")) {
      return makeMockResponse([
        {
          id: 55,
          name: "created-via-webhook",
          full_name: "suryatejayadav8/created-via-webhook",
          description: "Synced via webhook",
          html_url: "https://github.com/suryatejayadav8/created-via-webhook",
          language: "JavaScript",
          topics: [],
          visibility: "public",
          created_at: "2026-12-30T10:00:00Z",
          updated_at: "2026-12-30T10:00:00Z",
          pushed_at: "2026-12-30T10:00:00Z"
        }
      ]);
    }
    return makeMockResponse({ JavaScript: 500 });
  };

  const repoBody = JSON.stringify({
    action: "created",
    repository: { name: "created-via-webhook" }
  });
  const repoEventRes = await postGithubWebhook(
    new Request("https://portfolio.test/api/github-webhook", {
      method: "POST",
      headers: {
        "x-github-event": "repository",
        "x-github-delivery": "deliv-2",
        "x-hub-signature-256": signWebhookBody(repoBody, "super-webhook-secret")
      },
      body: repoBody
    })
  );
  assert.equal(repoEventRes.status, 200);
  const repoEventJson = await repoEventRes.json();
  assert.equal(repoEventJson.synced, true);
  assert.equal(repoEventJson.action, "created");
  assert.equal(repoEventJson.repoCount, 1);

  const statusRes = await getWebhookStatus();
  const statusJson = await statusRes.json();
  assert.equal(statusJson.configured, true);
  assert.equal(statusJson.lastWebhookEvent.repoName, "created-via-webhook");

  const pushBody = JSON.stringify({
    ref: "refs/heads/main",
    repository: { name: "created-via-webhook" }
  });
  const pushEventRes = await postGithubWebhook(
    new Request("https://portfolio.test/api/github-webhook", {
      method: "POST",
      headers: {
        "x-github-event": "push",
        "x-github-delivery": "deliv-3",
        "x-hub-signature-256": signWebhookBody(pushBody, "super-webhook-secret")
      },
      body: pushBody
    })
  );
  assert.equal(pushEventRes.status, 200);
  const pushEventJson = await pushEventRes.json();
  assert.equal(pushEventJson.synced, true);
  assert.equal(pushEventJson.event, "push");

  const releaseBody = JSON.stringify({
    action: "published",
    repository: { name: "created-via-webhook" },
    release: { tag_name: "v1.0.0" }
  });
  const releaseEventRes = await postGithubWebhook(
    new Request("https://portfolio.test/api/github-webhook", {
      method: "POST",
      headers: {
        "x-github-event": "release",
        "x-github-delivery": "deliv-4",
        "x-hub-signature-256": signWebhookBody(releaseBody, "super-webhook-secret")
      },
      body: releaseBody
    })
  );
  assert.equal(releaseEventRes.status, 200);
  const releaseEventJson = await releaseEventRes.json();
  assert.equal(releaseEventJson.synced, true);
  assert.equal(releaseEventJson.event, "release");
  assert.equal(releaseEventJson.action, "published");
});
