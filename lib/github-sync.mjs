/**
 * Shared GitHub REST API synchronization utility for Vercel Serverless Functions.
 * Uses only Node.js built-in fetch and standard web primitives (zero dependencies).
 * Supports optional GITHUB_TOKEN (server-side only), ETag conditional caching,
 * language breakdown enrichment, and graceful rate-limit fallback.
 */

const DEFAULT_GITHUB_USER = "suryatejayadav8";
const GITHUB_API_BASE = "https://api.github.com";
const GITHUB_USERNAME_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const DEFAULT_FRESH_TTL_MS = 30_000; // 30s server-side warm window before revalidating with ETag
const MAX_LANGUAGE_ENRICH_REPOS = 30;
const LANGUAGE_CONCURRENCY = 5;

const syncStore = {
  byUser: new Map(),
  languageCache: new Map(), // key: `${fullName}@${pushedAt}` -> string[]
  lastWebhookEvent: null
};

export function resolveGithubUsername(candidate) {
  const raw = String(candidate || process.env.GITHUB_USERNAME || DEFAULT_GITHUB_USER).trim();
  if (!GITHUB_USERNAME_RE.test(raw)) {
    const err = new Error("Invalid GitHub username format.");
    err.status = 400;
    throw err;
  }
  return raw;
}

function buildGithubHeaders(etag) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "suryateja-portfolio-sync/1.0",
    "X-GitHub-Api-Version": "2022-11-28"
  };

  const token = String(process.env.GITHUB_TOKEN || "").trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (etag) {
    headers["If-None-Match"] = etag;
  }
  return headers;
}

function parseRateLimit(headers) {
  const limit = Number(headers.get("x-ratelimit-limit"));
  const remaining = Number(headers.get("x-ratelimit-remaining"));
  const resetEpoch = Number(headers.get("x-ratelimit-reset"));
  return {
    limit: Number.isFinite(limit) ? limit : null,
    remaining: Number.isFinite(remaining) ? remaining : null,
    resetAt: Number.isFinite(resetEpoch) && resetEpoch > 0 ? new Date(resetEpoch * 1000).toISOString() : null
  };
}

function normalizeHomepage(homepage) {
  const raw = String(homepage || "").trim();
  if (!raw) return "";
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return "";
  }
  return "";
}

function normalizeProfile(rawProfile) {
  if (!rawProfile) return null;
  return {
    login: rawProfile.login,
    name: rawProfile.name || rawProfile.login,
    avatarUrl: rawProfile.avatar_url || "",
    htmlUrl: rawProfile.html_url || `https://github.com/${rawProfile.login}`,
    publicRepos: typeof rawProfile.public_repos === "number" ? rawProfile.public_repos : null,
    followers: typeof rawProfile.followers === "number" ? rawProfile.followers : null,
    updatedAt: rawProfile.updated_at || null
  };
}

function normalizeRepo(rawRepo, languages = null) {
  const primaryLanguage = rawRepo.language || null;
  const languageList = Array.isArray(languages) && languages.length > 0
    ? languages
    : primaryLanguage
      ? [primaryLanguage]
      : [];

  return {
    id: rawRepo.id,
    name: rawRepo.name,
    fullName: rawRepo.full_name,
    description: rawRepo.description || "",
    htmlUrl: rawRepo.html_url,
    homepage: normalizeHomepage(rawRepo.homepage),
    language: primaryLanguage,
    languages: languageList,
    topics: Array.isArray(rawRepo.topics) ? rawRepo.topics : [],
    stargazersCount: typeof rawRepo.stargazers_count === "number" ? rawRepo.stargazers_count : 0,
    forksCount: typeof rawRepo.forks_count === "number" ? rawRepo.forks_count : 0,
    watchersCount: typeof rawRepo.watchers_count === "number" ? rawRepo.watchers_count : 0,
    openIssuesCount: typeof rawRepo.open_issues_count === "number" ? rawRepo.open_issues_count : 0,
    defaultBranch: rawRepo.default_branch || "main",
    archived: Boolean(rawRepo.archived),
    fork: Boolean(rawRepo.fork),
    visibility: rawRepo.visibility || "public",
    createdAt: rawRepo.created_at || null,
    updatedAt: rawRepo.updated_at || null,
    pushedAt: rawRepo.pushed_at || null
  };
}

async function fetchProfileWithEtag(username, cachedEntry) {
  const url = `${GITHUB_API_BASE}/users/${encodeURIComponent(username)}`;
  const response = await fetch(url, {
    headers: buildGithubHeaders(cachedEntry?.profileEtag)
  });

  const rateLimit = parseRateLimit(response.headers);
  if (response.status === 304 && cachedEntry?.profile) {
    return {
      profile: cachedEntry.profile,
      etag: cachedEntry.profileEtag,
      notModified: true,
      rateLimit
    };
  }

  if (!response.ok) {
    const err = new Error(`GitHub profile API returned HTTP ${response.status}`);
    err.status = response.status;
    err.rateLimit = rateLimit;
    throw err;
  }

  const rawProfile = await response.json();
  return {
    profile: normalizeProfile(rawProfile),
    etag: response.headers.get("etag") || null,
    notModified: false,
    rateLimit
  };
}

async function fetchAllPublicReposWithEtag(username, cachedEntry) {
  const firstPageUrl = `${GITHUB_API_BASE}/users/${encodeURIComponent(username)}/repos?per_page=100&page=1&sort=updated&type=owner`;
  const firstResponse = await fetch(firstPageUrl, {
    headers: buildGithubHeaders(cachedEntry?.reposEtag)
  });

  const rateLimit = parseRateLimit(firstResponse.headers);

  if (firstResponse.status === 304 && Array.isArray(cachedEntry?.rawRepos)) {
    return {
      rawRepos: cachedEntry.rawRepos,
      etag: cachedEntry.reposEtag,
      notModified: true,
      rateLimit
    };
  }

  if (!firstResponse.ok) {
    const err = new Error(`GitHub repos API returned HTTP ${firstResponse.status}`);
    err.status = firstResponse.status;
    err.rateLimit = rateLimit;
    throw err;
  }

  const firstBatch = await firstResponse.json();
  const rawRepos = Array.isArray(firstBatch) ? [...firstBatch] : [];
  const etag = firstResponse.headers.get("etag") || null;

  if (Array.isArray(firstBatch) && firstBatch.length === 100) {
    let page = 2;
    while (page <= 10) {
      const pageUrl = `${GITHUB_API_BASE}/users/${encodeURIComponent(username)}/repos?per_page=100&page=${page}&sort=updated&type=owner`;
      const pageResponse = await fetch(pageUrl, {
        headers: buildGithubHeaders(null)
      });
      if (!pageResponse.ok) break;
      const batch = await pageResponse.json();
      if (!Array.isArray(batch) || batch.length === 0) break;
      rawRepos.push(...batch);
      if (batch.length < 100) break;
      page += 1;
    }
  }

  return {
    rawRepos,
    etag,
    notModified: false,
    rateLimit
  };
}

async function fetchRepoLanguages(fullName, pushedAt) {
  const cacheKey = `${fullName}@${pushedAt || "none"}`;
  if (syncStore.languageCache.has(cacheKey)) {
    return syncStore.languageCache.get(cacheKey);
  }

  try {
    const response = await fetch(`${GITHUB_API_BASE}/repos/${fullName}/languages`, {
      headers: buildGithubHeaders(null)
    });
    if (!response.ok) return null;
    const data = await response.json();
    const sorted = Object.entries(data || {})
      .sort((a, b) => b[1] - a[1])
      .map(([lang]) => lang)
      .slice(0, 6);
    syncStore.languageCache.set(cacheKey, sorted);
    return sorted;
  } catch {
    return null;
  }
}

async function enrichReposWithLanguages(rawRepos, rateLimit) {
  const hasToken = Boolean(String(process.env.GITHUB_TOKEN || "").trim());
  const remaining = rateLimit?.remaining;
  const canFetchUncached = hasToken || remaining === null || remaining > 18;

  const languagesByRepo = new Map();
  const pending = [];

  for (const repo of rawRepos.slice(0, MAX_LANGUAGE_ENRICH_REPOS)) {
    const cacheKey = `${repo.full_name}@${repo.pushed_at || "none"}`;
    if (syncStore.languageCache.has(cacheKey)) {
      languagesByRepo.set(repo.full_name, syncStore.languageCache.get(cacheKey));
    } else if (canFetchUncached) {
      pending.push(repo);
    }
  }

  // Only enrich uncached repos if we have comfortable rate limit headroom
  const maxToFetch = hasToken ? pending.length : Math.min(pending.length, Math.max(0, (remaining ?? 20) - 12));
  const slice = pending.slice(0, maxToFetch);

  for (let i = 0; i < slice.length; i += LANGUAGE_CONCURRENCY) {
    const batch = slice.slice(i, i + LANGUAGE_CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (repo) => {
        const langs = await fetchRepoLanguages(repo.full_name, repo.pushed_at);
        return [repo.full_name, langs];
      })
    );
    for (const [fullName, langs] of results) {
      if (langs) languagesByRepo.set(fullName, langs);
    }
  }

  return rawRepos.map((repo) => normalizeRepo(repo, languagesByRepo.get(repo.full_name) || null));
}

export function invalidateGithubSyncCache(eventInfo = null) {
  syncStore.byUser.clear();
  if (eventInfo) {
    syncStore.lastWebhookEvent = {
      ...eventInfo,
      receivedAt: new Date().toISOString()
    };
  }
}

export function getLastWebhookEvent() {
  return syncStore.lastWebhookEvent;
}

export async function syncGithubRepositories({
  username: requestedUser,
  forceRefresh = false
} = {}) {
  const username = resolveGithubUsername(requestedUser);
  const key = username.toLowerCase();
  const cachedEntry = syncStore.byUser.get(key) || null;
  const now = Date.now();

  if (
    !forceRefresh &&
    cachedEntry &&
    now - cachedEntry.fetchedAt < DEFAULT_FRESH_TTL_MS &&
    Array.isArray(cachedEntry.repos)
  ) {
    return {
      ok: true,
      source: "server-cache",
      syncedAt: new Date(cachedEntry.fetchedAt).toISOString(),
      username,
      profile: cachedEntry.profile,
      repos: cachedEntry.repos,
      rateLimit: cachedEntry.rateLimit,
      authenticated: Boolean(String(process.env.GITHUB_TOKEN || "").trim()),
      lastWebhookEvent: syncStore.lastWebhookEvent,
      stale: false
    };
  }

  try {
    const [profileRes, reposRes] = await Promise.all([
      fetchProfileWithEtag(username, forceRefresh ? cachedEntry : cachedEntry),
      fetchAllPublicReposWithEtag(username, cachedEntry)
    ]);

    const rateLimit = reposRes.rateLimit || profileRes.rateLimit;
    let normalizedRepos;

    if (reposRes.notModified && cachedEntry?.repos) {
      normalizedRepos = cachedEntry.repos;
    } else {
      normalizedRepos = await enrichReposWithLanguages(reposRes.rawRepos, rateLimit);
    }

    const publicRepos = normalizedRepos.filter((repo) => repo.visibility !== "private");

    const updatedEntry = {
      fetchedAt: now,
      profile: profileRes.profile,
      profileEtag: profileRes.etag,
      rawRepos: reposRes.rawRepos,
      reposEtag: reposRes.etag,
      repos: publicRepos,
      rateLimit
    };
    syncStore.byUser.set(key, updatedEntry);

    return {
      ok: true,
      source: reposRes.notModified ? "github-304" : "github-live",
      syncedAt: new Date(now).toISOString(),
      username,
      profile: profileRes.profile,
      repos: publicRepos,
      rateLimit,
      authenticated: Boolean(String(process.env.GITHUB_TOKEN || "").trim()),
      lastWebhookEvent: syncStore.lastWebhookEvent,
      stale: false
    };
  } catch (error) {
    const status = error?.status || 502;
    const rateLimit = error?.rateLimit || null;

    if (cachedEntry && Array.isArray(cachedEntry.repos)) {
      return {
        ok: true,
        source: "stale-cache",
        syncedAt: new Date(cachedEntry.fetchedAt).toISOString(),
        username,
        profile: cachedEntry.profile,
        repos: cachedEntry.repos,
        rateLimit,
        authenticated: Boolean(String(process.env.GITHUB_TOKEN || "").trim()),
        lastWebhookEvent: syncStore.lastWebhookEvent,
        stale: true,
        warning:
          status === 403 || status === 429
            ? "GitHub API rate limit reached; serving last verified repository snapshot."
            : error.message
      };
    }

    const err = new Error(error?.message || "Failed to fetch repositories from GitHub.");
    err.status = status;
    err.rateLimit = rateLimit;
    throw err;
  }
}
