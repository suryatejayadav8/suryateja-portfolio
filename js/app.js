(() => {
  "use strict";

  const DATA = window.PORTFOLIO_DATA;
  const GITHUB_USER = DATA.githubUsername;
  const CACHE_KEY = "suryateja_gh_cache_v2";
  const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes client cache
  const POLL_INTERVAL_MS = 60 * 1000; // 60 seconds background poll when tab is visible
  const MIN_FOCUS_REVALIDATE_MS = 30 * 1000; // Minimum 30s gap between focus revalidations
  const API_ENDPOINT = "/api/github-repos";
  const GOOGLE_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbz01jx_1Ok1MzfdQKw3j2mk7nF8aMfOB3Mw5CC8FIXrIvnVBt6UmHfZM4yAuWUhvNS6/exec";

  const CORE_CATEGORIES = [
    "All",
    "Full Stack",
    "Java",
    "DevOps & CI/CD",
    "Python",
    "Web Development",
    "Database"
  ];

  const ACRONYMS = new Set([
    "AI",
    "API",
    "APIS",
    "AWS",
    "CI",
    "CD",
    "CLI",
    "COD",
    "CRUD",
    "CSS",
    "DB",
    "EMS",
    "GUI",
    "HCL",
    "HTML",
    "HTTP",
    "HTTPS",
    "JDBC",
    "JPA",
    "JS",
    "JSON",
    "JSP",
    "JSTL",
    "JWT",
    "K8S",
    "ML",
    "MVC",
    "MYSQL",
    "OTP",
    "REST",
    "SQL",
    "TS",
    "UI",
    "UX"
  ]);

  const state = {
    activeCategory: "All",
    searchQuery: "",
    sortBy: "updated",
    liveReposByName: new Map(),
    allLiveRepos: [],
    syncedProjects: [],
    profileData: null,
    githubSyncStatus: "loading", // loading | live | cached | fallback | error
    syncSource: "",
    lastSyncedAt: 0,
    lastError: "",
    lastDeltaSummary: "",
    lastRepoFingerprint: "",
    lastSpotlightFingerprint: "",
    isRefreshing: false,
    pollTimerId: null
  };

  const els = {};

  function cacheDom() {
    els.navMenu = document.getElementById("navMenu");
    els.navToggle = document.getElementById("navToggle");
    els.navClose = document.getElementById("navClose");
    els.navLinks = Array.from(document.querySelectorAll(".nav-link"));
    els.tabButtons = Array.from(document.querySelectorAll("[data-tab-target]"));
    els.tabPanels = Array.from(document.querySelectorAll("[data-tab-panel]"));
    els.skillsGrid = document.getElementById("skillsGrid");
    els.categoryFilters = document.getElementById("categoryFilters");
    els.projectSort = document.getElementById("projectSort");
    els.projectSearch = document.getElementById("projectSearch");
    els.projectsGrid = document.getElementById("projectsGrid");
    els.projectsCount = document.getElementById("projectsCount");
    els.githubSyncBanner = document.getElementById("githubSyncBanner");
    els.githubSyncText = document.getElementById("githubSyncText");
    els.githubSyncMeta = document.getElementById("githubSyncMeta");
    els.githubRefreshBtn = document.getElementById("githubRefreshBtn");
    els.githubRetryBtn = document.getElementById("githubRetryBtn");
    els.heroRepoCount = document.getElementById("heroRepoCount");
    els.allReposToggle = document.getElementById("allReposToggle");
    els.allReposDrawer = document.getElementById("allReposDrawer");
    els.allReposList = document.getElementById("allReposList");
    els.modal = document.getElementById("projectModal");
    els.modalBody = document.getElementById("projectModalBody");
    els.modalClose = document.getElementById("projectModalClose");
    els.contactForm = document.forms["submit-to-google-sheet"];
    els.contactStatus = document.getElementById("contactStatus");
    els.contactSubmitBtn = document.getElementById("contactSubmitBtn");
    els.currentYear = document.getElementById("currentYear");
    els.workflowNodes = Array.from(document.querySelectorAll(".workflow-node"));
    els.workflowBadge = document.getElementById("workflowBadge");
    els.workflowDetailTitle = document.getElementById("workflowDetailTitle");
    els.workflowDetailDesc = document.getElementById("workflowDetailDesc");
    els.spotlightCarousel = document.getElementById("projectSpotlightCarousel");
    els.spotlightViewport = document.getElementById("spotlightViewport");
    els.spotlightTrack = document.getElementById("spotlightTrack");
    els.spotlightTabs = document.getElementById("spotlightTabs");
    els.spotlightPrev = document.getElementById("spotlightPrev");
    els.spotlightNext = document.getElementById("spotlightNext");
    els.spotlightStatusBadge = document.getElementById("spotlightStatusBadge");
    els.spotlightProgressFill = document.getElementById("spotlightProgressFill");
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(isoString) {
    if (!isoString) return "Recently";
    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) return "Recently";
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function formatTime(timestampMs) {
    if (!timestampMs) return "";
    const parsed = new Date(timestampMs);
    if (Number.isNaN(parsed.getTime())) return "";
    return parsed.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function normalizeExternalUrl(rawUrl) {
    const raw = String(rawUrl || "").trim();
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

  function formatRepoTitle(repoName) {
    return String(repoName || "")
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .filter(Boolean)
      .map((word) => {
        const upper = word.toUpperCase();
        if (ACRONYMS.has(upper)) return upper;
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(" ");
  }

  function formatTopicLabel(topic) {
    const raw = String(topic || "").trim();
    if (!raw) return "";
    const special = {
      springboot: "Spring Boot",
      "spring-boot": "Spring Boot",
      reactjs: "React.js",
      "react-js": "React.js",
      nextjs: "Next.js",
      nodejs: "Node.js",
      typescript: "TypeScript",
      javascript: "JavaScript",
      tailwindcss: "Tailwind CSS",
      "docker-compose": "Docker Compose",
      cicd: "CI/CD",
      "ci-cd": "CI/CD",
      devops: "DevOps",
      mysql: "MySQL",
      postgresql: "PostgreSQL",
      sqlite: "SQLite",
      github: "GitHub",
      sonarqube: "SonarQube",
      opencv: "OpenCV"
    };
    const lower = raw.toLowerCase();
    if (special[lower]) return special[lower];
    return formatRepoTitle(raw);
  }

  /* ---------------- Navigation & Scroll Spy ---------------- */
  function openNav() {
    if (!els.navMenu) return;
    els.navMenu.classList.add("is-open");
    els.navToggle?.setAttribute("aria-expanded", "true");
  }

  function closeNav() {
    if (!els.navMenu) return;
    els.navMenu.classList.remove("is-open");
    els.navToggle?.setAttribute("aria-expanded", "false");
  }

  function initNavigation() {
    els.navToggle?.addEventListener("click", openNav);
    els.navClose?.addEventListener("click", closeNav);
    els.navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        closeNav();
        const href = link.getAttribute("href");
        if (href && href.startsWith("#") && href.length > 1) {
          const targetSection = document.querySelector(href);
          if (targetSection) {
            registerRevealTargets(targetSection, true);
          }
        }
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeNav();
        closeProjectModal();
      }
    });

    const sections = Array.from(document.querySelectorAll("section[id], header[id]"));
    if ("IntersectionObserver" in window && sections.length > 0) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const id = entry.target.getAttribute("id");
            els.navLinks.forEach((link) => {
              const isMatch = link.getAttribute("href") === `#${id}`;
              link.classList.toggle("active", isMatch);
            });
          });
        },
        { rootMargin: "-35% 0px -55% 0px", threshold: 0.01 }
      );
      sections.forEach((section) => observer.observe(section));
    }
  }

  /* ---------------- About Tabs ---------------- */
  function initTabs() {
    els.tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tabTarget;
        els.tabButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active-link", active);
          b.setAttribute("aria-selected", String(active));
        });
        els.tabPanels.forEach((panel) => {
          const active = panel.dataset.tabPanel === target;
          panel.classList.toggle("active-tab", active);
          panel.hidden = !active;
        });
      });
    });
  }

  /* ---------------- Skills ---------------- */
  function renderSkills() {
    if (!els.skillsGrid) return;
    els.skillsGrid.innerHTML = DATA.skills
      .map(
        (group, idx) => `
        <article class="skill-group-card reveal-item" style="--reveal-delay: ${(idx % 3) * 160}ms;">
          <div class="skill-group-header">
            <span class="skill-group-icon" aria-hidden="true"><i class="${escapeHtml(group.icon)}"></i></span>
            <h3>${escapeHtml(group.group)}</h3>
          </div>
          <div class="skill-pills">
            ${group.items
              .map(
                (item) => `
                <span class="skill-pill">
                  <i class="${escapeHtml(item.iconClass)}" aria-hidden="true"></i>
                  <span>${escapeHtml(item.name)}</span>
                </span>
              `
              )
              .join("")}
          </div>
        </article>
      `
      )
      .join("");
    registerRevealTargets(els.skillsGrid, false);
  }

  /* ---------------- GitHub REST API & Sync Engine ---------------- */
  function readGithubCache() {
    const stores = [window.localStorage, window.sessionStorage];
    for (const store of stores) {
      try {
        const raw = store.getItem(CACHE_KEY);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.repos)) {
          return parsed;
        }
      } catch {
        // Ignore storage access errors
      }
    }
    return null;
  }

  function writeGithubCache(payload) {
    const serialized = JSON.stringify({
      savedAt: Date.now(),
      source: payload.source || "github",
      syncedAt: payload.syncedAt || new Date().toISOString(),
      profile: payload.profile || null,
      repos: payload.repos || [],
      rateLimit: payload.rateLimit || null
    });
    for (const store of [window.localStorage, window.sessionStorage]) {
      try {
        store.setItem(CACHE_KEY, serialized);
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  function normalizeDirectGithubProfile(raw) {
    if (!raw) return null;
    return {
      login: raw.login,
      name: raw.name || raw.login,
      avatarUrl: raw.avatar_url || "",
      htmlUrl: raw.html_url || `https://github.com/${raw.login}`,
      publicRepos: typeof raw.public_repos === "number" ? raw.public_repos : null,
      followers: typeof raw.followers === "number" ? raw.followers : null,
      updatedAt: raw.updated_at || null
    };
  }

  function normalizeDirectGithubRepo(raw) {
    const language = raw.language || null;
    return {
      id: raw.id,
      name: raw.name,
      fullName: raw.full_name,
      description: raw.description || "",
      htmlUrl: raw.html_url,
      homepage: normalizeExternalUrl(raw.homepage),
      language,
      languages: language ? [language] : [],
      topics: Array.isArray(raw.topics) ? raw.topics : [],
      stargazersCount: typeof raw.stargazers_count === "number" ? raw.stargazers_count : 0,
      forksCount: typeof raw.forks_count === "number" ? raw.forks_count : 0,
      watchersCount: typeof raw.watchers_count === "number" ? raw.watchers_count : 0,
      openIssuesCount: typeof raw.open_issues_count === "number" ? raw.open_issues_count : 0,
      defaultBranch: raw.default_branch || "main",
      archived: Boolean(raw.archived),
      fork: Boolean(raw.fork),
      visibility: raw.visibility || "public",
      createdAt: raw.created_at || null,
      updatedAt: raw.updated_at || null,
      pushedAt: raw.pushed_at || null
    };
  }

  async function fetchFromBackendApi(forceRefresh) {
    if (window.location.protocol === "file:") {
      return { available: false };
    }
    const url = forceRefresh ? `${API_ENDPOINT}?refresh=1` : API_ENDPOINT;
    let response;
    try {
      response = await fetch(url, {
        headers: { Accept: "application/json" },
        cache: forceRefresh ? "no-store" : "default"
      });
    } catch {
      return { available: false };
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      // Static local server (python -m http.server / npx serve) returns HTML or JS source
      return { available: false };
    }

    let data = null;
    try {
      data = await response.json();
    } catch {
      return { available: false };
    }

    if (response.status === 404 || response.status === 405 || response.status === 501) {
      return { available: false };
    }

    if (!response.ok || !data || data.ok === false) {
      const err = new Error((data && data.error) || `Backend sync returned HTTP ${response.status}`);
      err.status = response.status;
      err.rateLimit = data?.rateLimit || null;
      throw err;
    }

    return { available: true, payload: data };
  }

  async function fetchAllPublicReposDirect() {
    const repos = [];
    let page = 1;
    while (page <= 10) {
      const url = `https://api.github.com/users/${encodeURIComponent(
        GITHUB_USER
      )}/repos?per_page=100&page=${page}&sort=updated&type=owner`;
      const response = await fetch(url, {
        headers: { Accept: "application/vnd.github+json" }
      });
      if (!response.ok) {
        const err = new Error(`GitHub API returned HTTP ${response.status}`);
        err.status = response.status;
        const resetEpoch = Number(response.headers.get("x-ratelimit-reset"));
        if (Number.isFinite(resetEpoch) && resetEpoch > 0) {
          err.resetAt = new Date(resetEpoch * 1000).toISOString();
        }
        throw err;
      }
      const batch = await response.json();
      if (!Array.isArray(batch) || batch.length === 0) break;
      repos.push(...batch.map(normalizeDirectGithubRepo));
      if (batch.length < 100) break;
      page += 1;
    }
    return repos;
  }

  async function fetchGithubProfileDirect() {
    const url = `https://api.github.com/users/${encodeURIComponent(GITHUB_USER)}`;
    const response = await fetch(url, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!response.ok) {
      const err = new Error(`GitHub profile API returned HTTP ${response.status}`);
      err.status = response.status;
      throw err;
    }
    return normalizeDirectGithubProfile(await response.json());
  }

  async function fetchDirectFromGithub() {
    const [profile, repos] = await Promise.all([
      fetchGithubProfileDirect(),
      fetchAllPublicReposDirect()
    ]);
    return {
      ok: true,
      source: "github-direct",
      syncedAt: new Date().toISOString(),
      username: GITHUB_USER,
      profile,
      repos,
      rateLimit: null,
      stale: false
    };
  }

  function deduplicateTechList(items) {
    const seen = new Set();
    const result = [];
    for (const item of items) {
      const clean = String(item || "").trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(clean);
    }
    return result;
  }

  function inferCategoriesFromRepo(repo, curated) {
    const cats = new Set(Array.isArray(curated?.categories) ? curated.categories : []);
    const text = [
      repo.name,
      repo.description,
      repo.language,
      ...(repo.languages || []),
      ...(repo.topics || [])
    ]
      .join(" ")
      .toLowerCase();

    if (/\b(java|spring|jsp|maven|hibernate|tomcat|jakarta)\b/.test(text)) cats.add("Java");
    if (/\b(python|django|flask|pandas|opencv|numpy|fastapi)\b/.test(text)) cats.add("Python");
    if (/\b(docker|jenkins|kubernetes|k8s|ci\/cd|cicd|devops|sonarqube|prometheus|grafana|nginx|terraform|ansible)\b/.test(text)) {
      cats.add("DevOps & CI/CD");
    }
    if (/\b(mysql|sqlite|postgres|postgresql|mongodb|database|sql|jdbc|jpa|hibernate)\b/.test(text)) {
      cats.add("Database");
    }
    if (/\b(react|vite|html|css|javascript|typescript|tailwind|next\.?js|frontend|web)\b/.test(text)) {
      cats.add("Web Development");
    }
    if (
      /\b(full[- ]?stack|e-?commerce)\b/.test(text) ||
      ((cats.has("Java") || cats.has("Python")) && cats.has("Web Development"))
    ) {
      cats.add("Full Stack");
    }

    if (cats.size === 0 && repo.language) {
      cats.add(repo.language);
    }
    if (cats.size === 0) {
      cats.add("Web Development");
    }

    const list = Array.from(cats);
    const primary = curated?.category || list[0] || "GitHub Repo";
    return { primary, list };
  }

  function buildAutoArchitectureNote(repo) {
    const parts = [];
    if (repo.language) parts.push(`Built primarily with ${repo.language}`);
    if (Array.isArray(repo.languages) && repo.languages.length > 1) {
      parts.push(`using ${repo.languages.join(", ")}`);
    }
    if (repo.defaultBranch) {
      parts.push(`on default branch ${repo.defaultBranch}`);
    }
    const base = parts.length ? `${parts.join(" ")}.` : `Public GitHub repository under @${GITHUB_USER}.`;
    const topicsText =
      Array.isArray(repo.topics) && repo.topics.length
        ? ` Topics: ${repo.topics.map(formatTopicLabel).join(", ")}.`
        : "";
    return `${base}${topicsText} Automatically synchronized via the GitHub REST API.`;
  }

  function buildAutoFeatures(repo) {
    const features = [];
    if (Array.isArray(repo.languages) && repo.languages.length > 0) {
      features.push(`Primary stack: ${repo.languages.join(" · ")}`);
    }
    if (repo.homepage) {
      features.push("Live deployment URL linked directly from GitHub repository homepage");
    }
    if (Array.isArray(repo.topics) && repo.topics.length > 0) {
      features.push(`Tagged topics: ${repo.topics.slice(0, 5).map(formatTopicLabel).join(", ")}`);
    }
    if (repo.defaultBranch) {
      features.push(`Synced from default branch ${repo.defaultBranch}`);
    }
    return features.slice(0, 3);
  }

  function normalizeCuratedFallbackProject(project) {
    return {
      ...project,
      primaryLanguage: project.fallbackMeta?.language || "Mixed",
      languages: project.fallbackMeta?.language ? [project.fallbackMeta.language] : [],
      stars: project.fallbackMeta?.stars ?? 0,
      forks: project.fallbackMeta?.forks ?? 0,
      createdAt: project.fallbackMeta?.createdAt || null,
      updatedAt: project.fallbackMeta?.updatedAt || null,
      pushedAt: project.fallbackMeta?.updatedAt || null,
      featured: project.featured !== false,
      isSyncedFromGithub: false
    };
  }

  function mergeLiveAndCuratedProjects(liveRepos, curatedProjects) {
    const curatedList = Array.isArray(curatedProjects) ? curatedProjects : [];
    const curatedByRepo = new Map();
    const manualOnlyProjects = [];

    for (const item of curatedList) {
      if (item.manualOnly || !item.repoName) {
        manualOnlyProjects.push(normalizeCuratedFallbackProject(item));
      } else {
        curatedByRepo.set(item.repoName.toLowerCase(), item);
      }
    }

    if (!Array.isArray(liveRepos)) {
      return curatedList.map(normalizeCuratedFallbackProject);
    }

    const syncedFromGithub = liveRepos.map((repo) => {
      const curated = curatedByRepo.get(String(repo.name || "").toLowerCase()) || null;
      const { primary: primaryCategory, list: categories } = inferCategoriesFromRepo(repo, curated);
      const formattedTopics = (repo.topics || []).map(formatTopicLabel);
      const liveTechs = [
        ...(repo.languages || []),
        ...(repo.language ? [repo.language] : []),
        ...formattedTopics
      ];
      const mergedTechs = deduplicateTechList([
        ...liveTechs,
        ...(curated?.technologies || [])
      ]);

      const title = curated?.title || formatRepoTitle(repo.name);
      const shortDescription =
        (curated?.shortDescription && curated.shortDescription.trim()) ||
        (repo.description && repo.description.trim()) ||
        `Public GitHub repository automatically synced from @${GITHUB_USER}.`;

      const liveUrl = normalizeExternalUrl(repo.homepage) || curated?.liveUrl || "";
      const status = repo.archived
        ? "Archived"
        : curated?.status || (repo.fork ? "Forked Repo" : "Live on GitHub");

      return {
        repoName: repo.name,
        title,
        category: primaryCategory,
        categories,
        status,
        thumbnail: curated?.thumbnail || "",
        thumbnailAlt: curated?.thumbnailAlt || `${title} repository preview`,
        detailsUrl: curated?.detailsUrl || "",
        shortDescription,
        architectureNote: curated?.architectureNote || buildAutoArchitectureNote(repo),
        features: curated?.features || buildAutoFeatures(repo),
        technologies: mergedTechs.length ? mergedTechs : [repo.language || "GitHub"],
        githubUrl: repo.htmlUrl || curated?.githubUrl || `https://github.com/${GITHUB_USER}/${repo.name}`,
        liveUrl,
        featured: Boolean(curated && curated.featured !== false),
        isSyncedFromGithub: true,
        primaryLanguage: repo.language || curated?.fallbackMeta?.language || "Mixed",
        languages: repo.languages?.length
          ? repo.languages
          : repo.language
            ? [repo.language]
            : [],
        topics: repo.topics || [],
        stars: repo.stargazersCount ?? 0,
        forks: repo.forksCount ?? 0,
        defaultBranch: repo.defaultBranch || "main",
        createdAt: repo.createdAt || curated?.fallbackMeta?.createdAt || null,
        updatedAt: repo.updatedAt || repo.pushedAt || curated?.fallbackMeta?.updatedAt || null,
        pushedAt: repo.pushedAt || repo.updatedAt || null
      };
    });

    return [...syncedFromGithub, ...manualOnlyProjects];
  }

  function computeReposFingerprint(repos) {
    if (!Array.isArray(repos)) return "none";
    return repos
      .map((r) =>
        [
          r.name,
          r.description || "",
          r.language || "",
          (r.languages || []).join(","),
          (r.topics || []).join(","),
          r.homepage || "",
          r.stargazersCount ?? 0,
          r.forksCount ?? 0,
          r.createdAt || "",
          r.updatedAt || "",
          r.pushedAt || "",
          r.archived ? "1" : "0"
        ].join("|")
      )
      .sort()
      .join("\n");
  }

  function describeRepoDelta(previousRepos, nextRepos) {
    if (!Array.isArray(previousRepos) || previousRepos.length === 0) return "";
    const prevMap = new Map(previousRepos.map((r) => [r.name.toLowerCase(), r]));
    const nextMap = new Map(nextRepos.map((r) => [r.name.toLowerCase(), r]));

    let added = 0;
    let removed = 0;
    let updated = 0;

    for (const [key, nextRepo] of nextMap.entries()) {
      const prevRepo = prevMap.get(key);
      if (!prevRepo) {
        added += 1;
      } else if (computeReposFingerprint([prevRepo]) !== computeReposFingerprint([nextRepo])) {
        updated += 1;
      }
    }

    for (const key of prevMap.keys()) {
      if (!nextMap.has(key)) removed += 1;
    }

    const parts = [];
    if (added > 0) parts.push(`+${added} added`);
    if (updated > 0) parts.push(`${updated} updated`);
    if (removed > 0) parts.push(`-${removed} removed`);
    return parts.join(", ");
  }

  function applyGithubData({ profile, repos, statusLabel, source, syncedAt, errorMessage, deltaSummary }) {
    const previousRepos = state.allLiveRepos;
    const hasLiveArray = Array.isArray(repos);
    const nextFingerprint = hasLiveArray ? computeReposFingerprint(repos) : "fallback";
    const dataChanged = nextFingerprint !== state.lastRepoFingerprint;

    state.profileData = profile || state.profileData || null;
    if (hasLiveArray) {
      state.allLiveRepos = repos;
      state.liveReposByName = new Map(repos.map((repo) => [repo.name.toLowerCase(), repo]));
    }
    state.githubSyncStatus = statusLabel;
    state.syncSource = source || state.syncSource;
    state.lastSyncedAt = syncedAt ? new Date(syncedAt).getTime() || Date.now() : Date.now();
    state.lastError = errorMessage || "";
    if (deltaSummary !== undefined) {
      state.lastDeltaSummary = deltaSummary;
    } else if (dataChanged && previousRepos.length > 0 && hasLiveArray) {
      state.lastDeltaSummary = describeRepoDelta(previousRepos, repos);
    }

    state.syncedProjects = mergeLiveAndCuratedProjects(
      hasLiveArray ? repos : null,
      DATA.projects
    );

    const publicRepoCount =
      typeof state.profileData?.publicRepos === "number"
        ? state.profileData.publicRepos
        : hasLiveArray
          ? repos.length
          : state.syncedProjects.length;

    if (els.heroRepoCount) {
      els.heroRepoCount.textContent = `${publicRepoCount} Public Repos`;
    }

    updateSyncBanner();

    if (dataChanged || state.syncedProjects.length === 0) {
      state.lastRepoFingerprint = nextFingerprint;
      const availableCats = new Set(getCategories().map((c) => c.name));
      if (!availableCats.has(state.activeCategory)) {
        state.activeCategory = "All";
      }
      renderCategoryFilters();
      renderProjects();
      renderSpotlightCarousel();
      renderAllReposList();
    }
  }

  function updateSyncBanner() {
    if (!els.githubSyncBanner || !els.githubSyncText) return;
    els.githubSyncBanner.dataset.status = state.githubSyncStatus;

    if (els.githubRefreshBtn) {
      els.githubRefreshBtn.disabled = state.isRefreshing;
      els.githubRefreshBtn.classList.toggle("is-spinning", state.isRefreshing);
      const label = els.githubRefreshBtn.querySelector("span");
      if (label) label.textContent = state.isRefreshing ? "Syncing…" : "Refresh";
    }

    const timeText = state.lastSyncedAt ? `Last synced ${formatTime(state.lastSyncedAt)}` : "Auto-sync: 60s";
    const deltaText = state.lastDeltaSummary ? ` · ${state.lastDeltaSummary}` : "";

    if (state.githubSyncStatus === "loading") {
      els.githubSyncText.textContent = `Syncing live repositories from GitHub (@${GITHUB_USER})…`;
      if (els.githubSyncMeta) els.githubSyncMeta.textContent = "Fetching latest public repos, languages, and URLs";
      if (els.githubRetryBtn) els.githubRetryBtn.hidden = true;
    } else if (state.githubSyncStatus === "live" || state.githubSyncStatus === "cached") {
      const count = state.allLiveRepos.length;
      const modeLabel =
        state.syncSource === "github-direct"
          ? "Direct GitHub REST API"
          : state.githubSyncStatus === "cached"
            ? "Cached GitHub sync"
            : "GitHub Sync Service";
      els.githubSyncText.textContent = `Synced ${count} public ${count === 1 ? "repository" : "repositories"} live from GitHub (@${GITHUB_USER})${deltaText}.`;
      if (els.githubSyncMeta) {
        els.githubSyncMeta.textContent = `${modeLabel} · ${timeText} · Auto-polls every 60s`;
      }
      if (els.githubRetryBtn) els.githubRetryBtn.hidden = true;
    } else {
      const reason = state.lastError || "GitHub API rate limit or network error.";
      els.githubSyncText.textContent =
        state.syncedProjects.length > 0
          ? `Showing verified portfolio snapshot (${reason})`
          : `Unable to load GitHub repositories (${reason})`;
      if (els.githubSyncMeta) {
        els.githubSyncMeta.textContent = "Click Retry Sync to fetch live GitHub updates";
      }
      if (els.githubRetryBtn) els.githubRetryBtn.hidden = false;
    }
  }

  async function loadGithubData(options = {}) {
    const forceRefresh = typeof options === "boolean" ? options : Boolean(options.forceRefresh);
    const isBackground = typeof options === "object" ? Boolean(options.isBackground) : false;

    if (state.isRefreshing) return;
    state.isRefreshing = true;

    const cached = readGithubCache();
    const cacheIsFresh = Boolean(cached && Date.now() - cached.savedAt < CACHE_TTL_MS);

    if (!forceRefresh && !isBackground && cached) {
      applyGithubData({
        profile: cached.profile,
        repos: cached.repos,
        statusLabel: "cached",
        source: "client-cache",
        syncedAt: cached.savedAt
      });
      // If cache is still fresh (< 30s), skip immediate network hit
      if (Date.now() - cached.savedAt < MIN_FOCUS_REVALIDATE_MS) {
        state.isRefreshing = false;
        updateSyncBanner();
        return;
      }
    } else if (!isBackground && !cached) {
      state.githubSyncStatus = "loading";
      updateSyncBanner();
      renderLoadingProjects();
    } else {
      updateSyncBanner();
    }

    try {
      let payload = null;
      const backendResult = await fetchFromBackendApi(forceRefresh);
      if (backendResult.available) {
        payload = backendResult.payload;
      } else {
        payload = await fetchDirectFromGithub();
      }

      writeGithubCache(payload);
      applyGithubData({
        profile: payload.profile,
        repos: payload.repos,
        statusLabel: payload.stale ? "cached" : "live",
        source: payload.source || (backendResult.available ? "backend-live" : "github-direct"),
        syncedAt: payload.syncedAt || Date.now(),
        errorMessage: payload.warning || ""
      });
    } catch (error) {
      if (cached && Array.isArray(cached.repos) && cached.repos.length > 0) {
        applyGithubData({
          profile: cached.profile,
          repos: cached.repos,
          statusLabel: "cached",
          source: "client-cache",
          syncedAt: cached.savedAt,
          errorMessage: error?.message || "Rate limit or network error"
        });
      } else if (!isBackground) {
        applyGithubData({
          profile: null,
          repos: null,
          statusLabel: DATA.projects?.length ? "fallback" : "error",
          source: "snapshot-fallback",
          syncedAt: Date.now(),
          errorMessage: error?.message || "GitHub API unavailable"
        });
      } else {
        state.lastError = error?.message || "Background sync failed";
        updateSyncBanner();
      }
    } finally {
      state.isRefreshing = false;
      updateSyncBanner();
    }
  }

  function initGithubAutoSync() {
    if (state.pollTimerId !== null) {
      clearInterval(state.pollTimerId);
    }

    state.pollTimerId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadGithubData({ forceRefresh: true, isBackground: true });
      }
    }, POLL_INTERVAL_MS);

    const revalidateIfStale = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - state.lastSyncedAt >= MIN_FOCUS_REVALIDATE_MS) {
        loadGithubData({ forceRefresh: true, isBackground: true });
      }
    };

    document.addEventListener("visibilitychange", revalidateIfStale);
    window.addEventListener("focus", revalidateIfStale);
  }

  /* ---------------- Projects Filtering & Rendering ---------------- */
  function getActiveProjectsPool() {
    return state.syncedProjects;
  }

  function getCategories() {
    const pool = getActiveProjectsPool();
    const extraCats = new Set();
    for (const p of pool) {
      for (const cat of p.categories || []) {
        if (!CORE_CATEGORIES.includes(cat)) extraCats.add(cat);
      }
    }
    const ordered = [...CORE_CATEGORIES, ...Array.from(extraCats).sort()];
    return ordered
      .map((cat) => {
        const count =
          cat === "All"
            ? pool.length
            : pool.filter((p) => (p.categories || []).includes(cat)).length;
        return { name: cat, count };
      })
      .filter(({ name, count }) => name === "All" || CORE_CATEGORIES.includes(name) || count > 0);
  }

  function renderCategoryFilters() {
    if (!els.categoryFilters) return;
    const cats = getCategories();
    els.categoryFilters.innerHTML = cats
      .map(
        ({ name, count }) => `
        <button
          type="button"
          class="filter-chip ${state.activeCategory === name ? "active" : ""}"
          data-category="${escapeHtml(name)}"
          aria-pressed="${state.activeCategory === name}"
        >
          <span>${escapeHtml(name)}</span>
          <span class="chip-count">${count}</span>
        </button>
      `
      )
      .join("");

    els.categoryFilters.querySelectorAll(".filter-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeCategory = btn.dataset.category;
        renderCategoryFilters();
        renderProjects(true);
      });
    });
  }

  function toEpochMs(iso) {
    if (!iso) return 0;
    const t = new Date(iso).getTime();
    return Number.isNaN(t) ? 0 : t;
  }

  function sortProjects(list) {
    const copy = [...list];
    if (state.sortBy === "featured") {
      return copy.sort((a, b) => {
        if (Boolean(b.featured) !== Boolean(a.featured)) return b.featured ? 1 : -1;
        return toEpochMs(b.updatedAt || b.pushedAt) - toEpochMs(a.updatedAt || a.pushedAt);
      });
    }
    if (state.sortBy === "created") {
      return copy.sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
    }
    if (state.sortBy === "stars") {
      return copy.sort((a, b) => {
        const starDiff = (b.stars ?? 0) - (a.stars ?? 0);
        if (starDiff !== 0) return starDiff;
        return toEpochMs(b.updatedAt || b.pushedAt) - toEpochMs(a.updatedAt || a.pushedAt);
      });
    }
    // Default: Recently Updated (newest commits/repo updates at top)
    return copy.sort(
      (a, b) => toEpochMs(b.updatedAt || b.pushedAt) - toEpochMs(a.updatedAt || a.pushedAt)
    );
  }

  function getFilteredProjects() {
    const pool = getActiveProjectsPool();
    const query = state.searchQuery.trim().toLowerCase();
    const filtered = pool.filter((project) => {
      const matchesCat =
        state.activeCategory === "All" ||
        (project.categories || []).includes(state.activeCategory);
      if (!matchesCat) return false;
      if (!query) return true;

      const haystack = [
        project.title,
        project.repoName,
        project.shortDescription,
        project.status,
        project.primaryLanguage,
        ...(project.technologies || []),
        ...(project.features || []),
        ...(project.categories || [])
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
    return sortProjects(filtered);
  }

  function getMergedRepoMeta(project) {
    const live = project.repoName
      ? state.liveReposByName.get(project.repoName.toLowerCase())
      : null;
    if (!live) {
      return {
        language: project.primaryLanguage || project.fallbackMeta?.language || "Mixed",
        stars: project.stars ?? project.fallbackMeta?.stars ?? 0,
        forks: project.forks ?? project.fallbackMeta?.forks ?? 0,
        createdAt: project.createdAt || project.fallbackMeta?.createdAt || null,
        updatedAt: project.updatedAt || project.fallbackMeta?.updatedAt || null,
        isLive: false
      };
    }
    return {
      language: live.language || project.primaryLanguage || "Mixed",
      stars: typeof live.stargazersCount === "number" ? live.stargazersCount : 0,
      forks: typeof live.forksCount === "number" ? live.forksCount : 0,
      createdAt: live.createdAt || project.createdAt || null,
      updatedAt: live.updatedAt || live.pushedAt || project.updatedAt || null,
      isLive: true
    };
  }

  function renderProjectThumbnail(project, { eager = false, width = 640, height = 360 } = {}) {
    if (project.thumbnail) {
      return `
        <img
          src="${escapeHtml(project.thumbnail)}"
          alt="${escapeHtml(project.thumbnailAlt || `${project.title} preview`)}"
          ${eager ? "" : 'loading="lazy"'}
          width="${width}"
          height="${height}"
        >
      `;
    }
    const lang = project.primaryLanguage || "Repository";
    return `
      <div class="project-thumb-generated" aria-label="${escapeHtml(project.title)} preview">
        <span class="project-thumb-generated-lang">
          <i class="fa-brands fa-github" aria-hidden="true"></i>
          <span>${escapeHtml(lang)}</span>
        </span>
        <strong class="project-thumb-generated-title">${escapeHtml(project.title)}</strong>
        <span class="project-thumb-generated-slug">${escapeHtml(GITHUB_USER)}/${escapeHtml(project.repoName)}</span>
      </div>
    `;
  }

  function renderLoadingProjects() {
    if (!els.projectsGrid) return;
    if (els.projectsCount) {
      els.projectsCount.textContent = "Loading live repositories from GitHub…";
    }
    els.projectsGrid.innerHTML = Array.from({ length: 3 })
      .map(
        () => `
        <article class="project-card-skeleton" aria-hidden="true">
          <div class="skeleton-thumb"></div>
          <div class="skeleton-body">
            <div class="skeleton-line is-title"></div>
            <div class="skeleton-line is-short"></div>
            <div class="skeleton-line"></div>
            <div class="skeleton-line"></div>
            <div class="skeleton-pills">
              <span class="skeleton-pill"></span>
              <span class="skeleton-pill"></span>
              <span class="skeleton-pill"></span>
            </div>
          </div>
        </article>
      `
      )
      .join("");
  }

  function renderProjects(immediateReveal = false) {
    if (!els.projectsGrid) return;
    const pool = getActiveProjectsPool();
    const filtered = getFilteredProjects();

    if (els.projectsCount) {
      els.projectsCount.textContent = `Showing ${filtered.length} of ${pool.length} ${pool.length === 1 ? "project" : "projects"}`;
    }

    if (state.githubSyncStatus === "error" && pool.length === 0) {
      els.projectsGrid.innerHTML = `
        <div class="empty-projects">
          <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
          <h3>Unable to sync GitHub repositories</h3>
          <p>${escapeHtml(state.lastError || "GitHub API is temporarily unavailable or rate-limited.")}</p>
          <button type="button" class="btn btn-primary" id="errorRetrySyncBtn">Retry Sync</button>
        </div>
      `;
      document
        .getElementById("errorRetrySyncBtn")
        ?.addEventListener("click", () => loadGithubData({ forceRefresh: true }));
      return;
    }

    if (pool.length === 0) {
      els.projectsGrid.innerHTML = `
        <div class="empty-projects">
          <i class="fa-brands fa-github" aria-hidden="true"></i>
          <h3>No public GitHub repositories yet</h3>
          <p>Create a new public repository on GitHub (@${escapeHtml(GITHUB_USER)}) and click Refresh to sync it here automatically.</p>
          <button type="button" class="btn btn-primary" id="emptyRefreshSyncBtn">Refresh Repositories</button>
        </div>
      `;
      document
        .getElementById("emptyRefreshSyncBtn")
        ?.addEventListener("click", () => loadGithubData({ forceRefresh: true }));
      return;
    }

    if (filtered.length === 0) {
      els.projectsGrid.innerHTML = `
        <div class="empty-projects">
          <i class="fa-solid fa-folder-open" aria-hidden="true"></i>
          <h3>No matching projects found</h3>
          <p>Try clearing your search query or switching to the All category.</p>
          <button type="button" class="btn btn-primary" id="resetProjectsFilterBtn">Reset Filters</button>
        </div>
      `;
      document
        .getElementById("resetProjectsFilterBtn")
        ?.addEventListener("click", () => {
          state.activeCategory = "All";
          state.searchQuery = "";
          if (els.projectSearch) els.projectSearch.value = "";
          renderCategoryFilters();
          renderProjects(true);
        });
      return;
    }

    els.projectsGrid.innerHTML = filtered
      .map((project, idx) => {
        const meta = getMergedRepoMeta(project);
        const techs = project.technologies || [];
        const topTechs = techs.slice(0, 6);
        const extraTechCount = techs.length - topTechs.length;
        const delayMs = (idx % 3) * 140;
        const features = (project.features || []).slice(0, 3);

        return `
          <article class="project-card reveal-item" style="--reveal-delay: ${delayMs}ms;">
            <div class="project-thumb-wrap">
              ${renderProjectThumbnail(project, { eager: idx < 3, width: 640, height: 360 })}
              <span class="project-status-badge">${escapeHtml(project.status)}</span>
              <span class="project-cat-badge">${escapeHtml(project.category)}</span>
            </div>

            <div class="project-card-body">
              <div class="project-title-row">
                <h3>${escapeHtml(project.title)}</h3>
                <code class="project-repo-slug">${escapeHtml(project.repoName)}</code>
              </div>

              <p class="project-desc">${escapeHtml(project.shortDescription)}</p>

              ${
                features.length
                  ? `<ul class="project-features">
                      ${features.map((feat) => `<li>${escapeHtml(feat)}</li>`).join("")}
                    </ul>`
                  : ""
              }

              <div class="project-tech-list">
                ${topTechs
                  .map((tech) => `<span class="tech-tag">${escapeHtml(tech)}</span>`)
                  .join("")}
                ${
                  extraTechCount > 0
                    ? `<span class="tech-tag tech-tag-more">+${extraTechCount} more</span>`
                    : ""
                }
              </div>

              <div class="project-meta-row" title="Repository metadata">
                <span><i class="fa-solid fa-code" aria-hidden="true"></i> ${escapeHtml(meta.language)}</span>
                <span><i class="fa-regular fa-star" aria-hidden="true"></i> ${meta.stars}</span>
                <span><i class="fa-solid fa-code-fork" aria-hidden="true"></i> ${meta.forks}</span>
                ${
                  meta.createdAt
                    ? `<span><i class="fa-regular fa-calendar" aria-hidden="true"></i> Created ${escapeHtml(formatDate(meta.createdAt))}</span>`
                    : ""
                }
                <span><i class="fa-regular fa-clock" aria-hidden="true"></i> Updated ${escapeHtml(formatDate(meta.updatedAt))}</span>
              </div>

              <div class="project-actions">
                <a
                  href="${escapeHtml(project.githubUrl)}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn btn-outline btn-sm"
                >
                  <i class="fa-brands fa-github" aria-hidden="true"></i>
                  <span>GitHub</span>
                </a>
                ${
                  project.liveUrl
                    ? `<a
                        href="${escapeHtml(project.liveUrl)}"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="btn btn-primary btn-sm"
                      >
                        <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                        <span>Live Demo</span>
                      </a>`
                    : ""
                }
                ${
                  project.detailsUrl
                    ? `<a
                        href="${escapeHtml(project.detailsUrl)}"
                        class="btn btn-primary btn-sm"
                      >
                        <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
                        <span>View Project Details</span>
                      </a>`
                    : `<button
                        type="button"
                        class="btn btn-ghost btn-sm"
                        data-project-detail="${escapeHtml(project.repoName)}"
                      >
                        <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
                        <span>Details</span>
                      </button>`
                }
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    els.projectsGrid.querySelectorAll("[data-project-detail]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openProjectModal(btn.dataset.projectDetail);
      });
    });

    registerRevealTargets(els.projectsGrid, immediateReveal);
  }

  function renderAllReposList() {
    if (!els.allReposList) return;
    if (!state.allLiveRepos.length) {
      els.allReposList.innerHTML = `<p class="muted-note">Live repository list unavailable right now. View all repositories directly on <a href="https://github.com/${escapeHtml(
        GITHUB_USER
      )}?tab=repositories" target="_blank" rel="noopener noreferrer">GitHub</a>.</p>`;
      return;
    }

    els.allReposList.innerHTML = state.allLiveRepos
      .map(
        (repo) => `
        <a
          class="live-repo-row"
          href="${escapeHtml(repo.htmlUrl)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          <div class="live-repo-main">
            <strong>${escapeHtml(repo.name)}</strong>
            <span>${escapeHtml(repo.description || "Repository without GitHub summary — synced automatically in portfolio.")}</span>
          </div>
          <div class="live-repo-stats">
            <span>${escapeHtml(repo.language || "Mixed")}</span>
            <span>★ ${repo.stargazersCount ?? 0}</span>
            <span>⑂ ${repo.forksCount ?? 0}</span>
            <span>${escapeHtml(formatDate(repo.updatedAt))}</span>
          </div>
        </a>
      `
      )
      .join("");
  }

  function openProjectModal(repoName) {
    const project = getActiveProjectsPool().find(
      (p) => p.repoName.toLowerCase() === String(repoName || "").toLowerCase()
    );
    if (!project || !els.modal || !els.modalBody) return;
    const meta = getMergedRepoMeta(project);

    els.modalBody.innerHTML = `
      <div class="modal-thumb">
        ${renderProjectThumbnail(project, { eager: true, width: 960, height: 540 })}
      </div>
      <div class="modal-badges">
        <span class="project-status-badge static">${escapeHtml(project.status)}</span>
        <span class="project-cat-badge static">${escapeHtml(project.category)}</span>
      </div>
      <h2 id="projectModalTitle">${escapeHtml(project.title)}</h2>
      <p class="modal-repo-line">Repository: <code>${escapeHtml(project.repoName)}</code></p>
      <p class="modal-desc">${escapeHtml(project.shortDescription)}</p>

      <div class="modal-section">
        <h4>Architecture & Implementation</h4>
        <p>${escapeHtml(project.architectureNote)}</p>
      </div>

      <div class="modal-section">
        <h4>Key Features</h4>
        <ul class="project-features">
          ${(project.features || []).map((f) => `<li>${escapeHtml(f)}</li>`).join("")}
        </ul>
      </div>

      <div class="modal-section">
        <h4>Technologies &amp; Languages</h4>
        <div class="project-tech-list">
          ${(project.technologies || []).map((t) => `<span class="tech-tag">${escapeHtml(t)}</span>`).join("")}
        </div>
      </div>

      <div class="project-meta-row">
        <span><i class="fa-solid fa-code" aria-hidden="true"></i> Primary Language: ${escapeHtml(meta.language)}</span>
        <span><i class="fa-regular fa-star" aria-hidden="true"></i> ${meta.stars} Stars</span>
        <span><i class="fa-solid fa-code-fork" aria-hidden="true"></i> ${meta.forks} Forks</span>
        ${
          meta.createdAt
            ? `<span><i class="fa-regular fa-calendar" aria-hidden="true"></i> Created ${escapeHtml(formatDate(meta.createdAt))}</span>`
            : ""
        }
        <span><i class="fa-regular fa-clock" aria-hidden="true"></i> Updated ${escapeHtml(formatDate(meta.updatedAt))}</span>
      </div>

      <div class="modal-actions">
        ${
          project.detailsUrl
            ? `<a href="${escapeHtml(project.detailsUrl)}" class="btn btn-primary">
                <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
                <span>Open Full Case Study</span>
              </a>`
            : ""
        }
        <a href="${escapeHtml(project.githubUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
          <i class="fa-brands fa-github" aria-hidden="true"></i>
          <span>Open GitHub Repository</span>
        </a>
        ${
          project.liveUrl
            ? `<a href="${escapeHtml(project.liveUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
                <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                <span>Open Live Demo</span>
              </a>`
            : ""
        }
      </div>
    `;

    carouselState.isModalOpen = true;
    updateSpotlightStatus();
    els.modal.hidden = false;
    document.body.style.overflow = "hidden";
    els.modalClose?.focus();
  }

  function closeProjectModal() {
    if (!els.modal || els.modal.hidden) return;
    els.modal.hidden = true;
    document.body.style.overflow = "";
    carouselState.isModalOpen = false;
    carouselState.lastTick = performance.now();
    updateSpotlightStatus();
  }

  function initProjectControls() {
    state.syncedProjects = mergeLiveAndCuratedProjects(null, DATA.projects);
    renderCategoryFilters();
    renderProjects();

    els.projectSearch?.addEventListener("input", (event) => {
      state.searchQuery = event.target.value;
      renderProjects(true);
    });

    els.projectSort?.addEventListener("change", (event) => {
      state.sortBy = event.target.value;
      renderProjects(true);
    });

    els.githubRefreshBtn?.addEventListener("click", () => loadGithubData({ forceRefresh: true }));
    els.githubRetryBtn?.addEventListener("click", () => loadGithubData({ forceRefresh: true }));

    els.allReposToggle?.addEventListener("click", () => {
      if (!els.allReposDrawer) return;
      const willOpen = els.allReposDrawer.hidden;
      els.allReposDrawer.hidden = !willOpen;
      els.allReposToggle.setAttribute("aria-expanded", String(willOpen));
      els.allReposToggle.querySelector("span").textContent = willOpen
        ? "Hide Live GitHub Repo Directory"
        : "View All Public GitHub Repositories";
    });

    els.modalClose?.addEventListener("click", closeProjectModal);
    els.modal?.addEventListener("click", (event) => {
      if (event.target === els.modal) closeProjectModal();
    });
  }

  /* ---------------- Contact / Collaboration Form (Google Apps Script + Google Sheets) ---------------- */
  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  }

  function isValidPhone(phone) {
    if (!phone) return true;
    const digits = phone.replace(/[^\d]/g, "");
    return digits.length >= 7 && digits.length <= 15 && /^[+\d\s().-]+$/.test(phone);
  }

  function generateSubmissionId() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(
      now.getHours()
    )}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `COL-${stamp}-${rand}`;
  }

  function showContactStatus(type, message) {
    if (!els.contactStatus) return;
    els.contactStatus.hidden = false;
    els.contactStatus.className = `form-status ${type === "success" ? "is-success" : "is-error"}`;
    els.contactStatus.textContent = message;
  }

  function initContactForm() {
    if (!els.contactForm) return;

    let isSubmitting = false;
    let lastSubmissionFingerprint = "";
    let lastSubmissionTime = 0;

    els.contactForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (isSubmitting) return;

      const formData = new FormData(els.contactForm);
      const honeypot = String(formData.get("website") || "").trim();
      if (honeypot) {
        showContactStatus("error", "Submission blocked.");
        return;
      }

      const fullName = String(formData.get("Name") || "").trim();
      const email = String(formData.get("Email") || "").trim();
      const phone = String(formData.get("Phone") || "").trim();
      const company = String(formData.get("Company") || "").trim();
      const collaborationType = String(formData.get("CollaborationType") || "").trim();
      const subject = String(formData.get("Subject") || "").trim();
      const message = String(formData.get("Message") || "").trim();

      if (fullName.length < 2 || fullName.length > 100) {
        showContactStatus("error", "Please enter your full name (2–100 characters).");
        els.contactForm.querySelector('[name="Name"]')?.focus();
        return;
      }
      if (!isValidEmail(email)) {
        showContactStatus("error", "Please enter a valid email address.");
        els.contactForm.querySelector('[name="Email"]')?.focus();
        return;
      }
      if (!isValidPhone(phone)) {
        showContactStatus("error", "Please enter a valid phone number or leave it blank.");
        els.contactForm.querySelector('[name="Phone"]')?.focus();
        return;
      }
      if (!collaborationType) {
        showContactStatus("error", "Please select a collaboration type.");
        els.contactForm.querySelector('[name="CollaborationType"]')?.focus();
        return;
      }
      if (subject.length < 3 || subject.length > 150) {
        showContactStatus("error", "Please enter a subject (3–150 characters).");
        els.contactForm.querySelector('[name="Subject"]')?.focus();
        return;
      }
      if (message.length < 10 || message.length > 3000) {
        showContactStatus("error", "Please enter a message of at least 10 characters.");
        els.contactForm.querySelector('[name="Message"]')?.focus();
        return;
      }

      const fingerprint = `${email.toLowerCase()}|${subject}|${message}`;
      if (fingerprint === lastSubmissionFingerprint && Date.now() - lastSubmissionTime < 30000) {
        showContactStatus(
          "error",
          "This collaboration request was already submitted moments ago. Please wait before sending again."
        );
        return;
      }

      isSubmitting = true;
      if (els.contactSubmitBtn) {
        els.contactSubmitBtn.disabled = true;
        els.contactSubmitBtn.innerHTML =
          '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> <span>Saving to Google Drive…</span>';
      }
      if (els.contactStatus) {
        els.contactStatus.hidden = true;
        els.contactStatus.className = "form-status";
      }

      const now = new Date();
      const submissionId = generateSubmissionId();
      const payload = {
        submissionId,
        fullName,
        email,
        phone,
        company,
        collaborationType,
        subject,
        message,
        submissionDate: now.toLocaleDateString("en-CA"), // YYYY-MM-DD
        submissionTime: now.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true
        }),
        submittedAtIso: now.toISOString(),
        sourceOrigin: window.location.origin,
        website: ""
      };

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      try {
        // Use text/plain JSON body (CORS-simple request) so Google Apps Script responds
        // with readable JSON without failing an OPTIONS preflight or hiding errors with no-cors.
        const response = await fetch(GOOGLE_SCRIPT_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload),
          redirect: "follow",
          signal: controller.signal
        });

        let result = null;
        const contentType = response.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          result = await response.json();
        } else {
          const text = await response.text();
          try {
            result = JSON.parse(text);
          } catch {
            result = null;
          }
        }

        if (!response.ok || !result || result.success !== true) {
          const serverError =
            (result && (result.error || result.message)) ||
            `Google Drive endpoint returned HTTP ${response.status}.`;
          throw new Error(serverError);
        }

        lastSubmissionFingerprint = fingerprint;
        lastSubmissionTime = Date.now();
        els.contactForm.reset();

        const confirmedId = result.submissionId || submissionId;
        showContactStatus(
          "success",
          `Collaboration request saved to Google Drive (Reference ID: ${confirmedId}). Thank you for reaching out!`
        );
      } catch (error) {
        const isAbort = error && error.name === "AbortError";
        const detail = isAbort
          ? "Request timed out while contacting Google Drive."
          : error && error.message
          ? error.message
          : "Network or authorization error reaching the Google Apps Script endpoint.";

        showContactStatus(
          "error",
          `Failed to store submission: ${detail} Please verify the Google Apps Script Web App access is set to "Anyone" or email suraytejayadav8888@gmail.com directly.`
        );
      } finally {
        clearTimeout(timeoutId);
        isSubmitting = false;
        if (els.contactSubmitBtn) {
          els.contactSubmitBtn.disabled = false;
          els.contactSubmitBtn.innerHTML =
            '<i class="fa-regular fa-paper-plane" aria-hidden="true"></i> <span>Send Collaboration Request</span>';
        }
      }
    });
  }

  /* ---------------- Engineering Workflow Interactive Stages ---------------- */
  let revealObserver = null;
  const prefersReducedMotion = () =>
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function registerRevealTargets(root = document, immediate = false) {
    const items = Array.from(root.querySelectorAll(".reveal-item"));
    if (!items.length) return;

    if (immediate || !revealObserver) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    items.forEach((el) => {
      if (!el.classList.contains("is-visible")) {
        revealObserver.observe(el);
      }
    });
  }

  function prepareSvgDrawIcons() {
    const shapes = document.querySelectorAll(
      ".svg-draw-icon path, .svg-draw-icon rect, .svg-draw-icon circle, .svg-draw-icon line, .svg-draw-icon polyline, .svg-draw-icon polygon"
    );
    shapes.forEach((shape) => {
      let length = 120;
      try {
        if (typeof shape.getTotalLength === "function") {
          length = Math.ceil(shape.getTotalLength());
        }
      } catch {
        length = 120;
      }
      shape.style.setProperty("--stroke-len", String(Math.max(length, 16)));
    });
  }

  function initScrollAnimations() {
    prepareSvgDrawIcons();

    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      registerRevealTargets(document, true);
      return;
    }

    document.documentElement.classList.add("js-anim-ready");

    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -16px 0px", threshold: 0.04 }
    );

    registerRevealTargets(document, false);
  }

  function initWorkflow() {
    if (!els.workflowNodes || !els.workflowNodes.length) return;
    els.workflowNodes.forEach((node) => {
      node.addEventListener("click", () => {
        els.workflowNodes.forEach((n) => {
          const active = n === node;
          n.classList.toggle("is-active", active);
          n.setAttribute("aria-selected", String(active));
        });
        if (els.workflowBadge && node.dataset.stage) {
          els.workflowBadge.textContent = node.dataset.stage;
        }
        if (els.workflowDetailTitle && node.dataset.title) {
          els.workflowDetailTitle.textContent = node.dataset.title;
        }
        if (els.workflowDetailDesc && node.dataset.desc) {
          els.workflowDetailDesc.textContent = node.dataset.desc;
        }
      });
    });
  }

  /* ---------------- Featured Spotlight Auto-Playing Carousel ---------------- */
  const SPOTLIGHT_INTERVAL_MS = 4500;
  const carouselState = {
    activeIndex: 0,
    slides: [],
    elapsedMs: 0,
    lastTick: 0,
    rafId: null,
    isHovered: false,
    isFocused: false,
    isModalOpen: false
  };

  function isCarouselPaused() {
    return (
      carouselState.isHovered ||
      carouselState.isFocused ||
      carouselState.isModalOpen ||
      document.hidden ||
      prefersReducedMotion()
    );
  }

  function updateSpotlightStatus() {
    if (!els.spotlightStatusBadge) return;
    if (prefersReducedMotion()) {
      els.spotlightStatusBadge.textContent = "Manual Mode";
      els.spotlightStatusBadge.dataset.paused = "true";
      return;
    }
    const paused = isCarouselPaused();
    els.spotlightStatusBadge.textContent = paused ? "Paused" : "Auto-Playing";
    els.spotlightStatusBadge.dataset.paused = paused ? "true" : "false";
  }

  function goToSpotlightSlide(targetIndex) {
    const count = carouselState.slides.length;
    if (!count || !els.spotlightTrack) return;

    const normalized = ((targetIndex % count) + count) % count;
    carouselState.activeIndex = normalized;
    carouselState.elapsedMs = 0;
    carouselState.lastTick = performance.now();

    els.spotlightTrack.style.transform = `translate3d(-${normalized * 100}%, 0, 0)`;

    Array.from(els.spotlightTrack.children).forEach((slideEl, idx) => {
      const active = idx === normalized;
      slideEl.classList.toggle("is-active", active);
      slideEl.setAttribute("aria-hidden", String(!active));
    });

    if (els.spotlightTabs) {
      Array.from(els.spotlightTabs.children).forEach((tabEl, idx) => {
        const active = idx === normalized;
        tabEl.classList.toggle("is-active", active);
        tabEl.setAttribute("aria-selected", String(active));
      });
    }

    if (els.spotlightProgressFill) {
      els.spotlightProgressFill.style.transform = "scaleX(0)";
    }
  }

  function stopSpotlightAutoplay() {
    if (carouselState.rafId !== null) {
      cancelAnimationFrame(carouselState.rafId);
      carouselState.rafId = null;
    }
  }

  function tickSpotlight(now) {
    if (carouselState.rafId === null) return;
    if (!carouselState.lastTick) carouselState.lastTick = now;

    const delta = Math.max(0, Math.min(now - carouselState.lastTick, 120));
    carouselState.lastTick = now;

    if (!isCarouselPaused()) {
      carouselState.elapsedMs += delta;
      const ratio = Math.min(carouselState.elapsedMs / SPOTLIGHT_INTERVAL_MS, 1);
      if (els.spotlightProgressFill) {
        els.spotlightProgressFill.style.transform = `scaleX(${ratio})`;
      }
      if (carouselState.elapsedMs >= SPOTLIGHT_INTERVAL_MS) {
        goToSpotlightSlide(carouselState.activeIndex + 1);
      }
    }

    carouselState.rafId = requestAnimationFrame(tickSpotlight);
  }

  function startSpotlightAutoplay() {
    if (prefersReducedMotion() || carouselState.slides.length < 2) {
      updateSpotlightStatus();
      return;
    }
    if (carouselState.rafId !== null) return;
    carouselState.lastTick = performance.now();
    updateSpotlightStatus();
    carouselState.rafId = requestAnimationFrame(tickSpotlight);
  }

  const SPOTLIGHT_TAB_LABEL_BY_REPO = {
    "springboot-devops-cicd-automation": "Student Management",
    "HCL-Employee-Management-System": "PeopleDesk EMS",
    "Mental-Math-Game-": "Mental Math Game",
    "online-shopping-management-system": "ELECTROHUB",
    "devops-cicd-project": "DevOps CI/CD"
  };

  function getSpotlightProjects() {
    const pool = getActiveProjectsPool();
    if (!pool.length) return [];
    const prioritized = [
      ...pool.filter((p) => p.featured),
      ...pool.filter((p) => !p.featured)
    ];
    return prioritized.slice(0, 5);
  }

  function renderSpotlightCarousel() {
    if (!els.spotlightCarousel || !els.spotlightTrack || !els.spotlightTabs) return;
    const featured = getSpotlightProjects();
    if (!featured.length) {
      els.spotlightCarousel.hidden = true;
      stopSpotlightAutoplay();
      return;
    }

    els.spotlightCarousel.hidden = false;
    const spotlightFingerprint = featured
      .map((p) => `${p.repoName}|${p.title}|${p.shortDescription}|${p.liveUrl}|${p.status}`)
      .join("\n");
    if (spotlightFingerprint === state.lastSpotlightFingerprint) return;
    state.lastSpotlightFingerprint = spotlightFingerprint;

    carouselState.slides = featured;

    els.spotlightTrack.innerHTML = featured
      .map((project, idx) => {
        const techs = (project.technologies || []).slice(0, 5);
        const slideNumber = String(idx + 1).padStart(2, "0");
        const totalCount = String(featured.length).padStart(2, "0");

        return `
          <article class="spotlight-slide ${idx === 0 ? "is-active" : ""}" aria-hidden="${idx !== 0}">
            <div class="spotlight-media">
              ${renderProjectThumbnail(project, { eager: idx === 0, width: 1024, height: 576 })}
              <span class="project-status-badge">${escapeHtml(project.status)}</span>
              <span class="project-cat-badge">${escapeHtml(project.category)}</span>
            </div>

            <div class="spotlight-body">
              <div class="spotlight-meta-top">
                <span class="spotlight-counter">Case Study ${slideNumber} / ${totalCount}</span>
                <code class="project-repo-slug">${escapeHtml(project.repoName)}</code>
              </div>

              <h3>${escapeHtml(project.title)}</h3>
              <p class="spotlight-desc">${escapeHtml(project.shortDescription)}</p>

              <div class="project-tech-list">
                ${techs.map((tech) => `<span class="tech-tag">${escapeHtml(tech)}</span>`).join("")}
              </div>

              <div class="spotlight-actions">
                ${
                  project.detailsUrl
                    ? `<a href="${escapeHtml(project.detailsUrl)}" class="btn btn-primary btn-sm">
                        <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
                        <span>View Project Details</span>
                      </a>`
                    : `<button type="button" class="btn btn-primary btn-sm" data-spotlight-detail="${escapeHtml(project.repoName)}">
                        <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
                        <span>View Project</span>
                      </button>`
                }
                <a
                  href="${escapeHtml(project.githubUrl)}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn btn-outline btn-sm"
                >
                  <i class="fa-brands fa-github" aria-hidden="true"></i>
                  <span>GitHub</span>
                </a>
                ${
                  project.liveUrl
                    ? `<a
                        href="${escapeHtml(project.liveUrl)}"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="btn btn-ghost btn-sm"
                      >
                        <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                        <span>Live Demo</span>
                      </a>`
                    : ""
                }
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    els.spotlightTabs.innerHTML = featured
      .map((project, idx) => {
        const label = SPOTLIGHT_TAB_LABEL_BY_REPO[project.repoName] || project.title;
        return `
          <button
            type="button"
            role="tab"
            class="spotlight-tab ${idx === 0 ? "is-active" : ""}"
            aria-selected="${idx === 0}"
            data-spotlight-index="${idx}"
          >
            <span class="spotlight-tab-num">${String(idx + 1).padStart(2, "0")}</span>
            <span>${escapeHtml(label)}</span>
          </button>
        `;
      })
      .join("");

    els.spotlightTrack.querySelectorAll("[data-spotlight-detail]").forEach((btn) => {
      btn.addEventListener("click", () => openProjectModal(btn.dataset.spotlightDetail));
    });

    els.spotlightTabs.querySelectorAll("[data-spotlight-index]").forEach((tab) => {
      tab.addEventListener("click", () => {
        goToSpotlightSlide(Number(tab.dataset.spotlightIndex));
      });
    });

    goToSpotlightSlide(Math.min(carouselState.activeIndex, featured.length - 1));
    stopSpotlightAutoplay();
    startSpotlightAutoplay();
  }

  function initSpotlightCarousel() {
    if (!els.spotlightCarousel || !els.spotlightTrack || !els.spotlightTabs) return;
    renderSpotlightCarousel();

    els.spotlightPrev?.addEventListener("click", () => {
      goToSpotlightSlide(carouselState.activeIndex - 1);
    });

    els.spotlightNext?.addEventListener("click", () => {
      goToSpotlightSlide(carouselState.activeIndex + 1);
    });

    els.spotlightCarousel.addEventListener("mouseenter", () => {
      carouselState.isHovered = true;
      updateSpotlightStatus();
    });

    els.spotlightCarousel.addEventListener("mouseleave", () => {
      carouselState.isHovered = false;
      carouselState.lastTick = performance.now();
      updateSpotlightStatus();
    });

    els.spotlightCarousel.addEventListener("focusin", () => {
      carouselState.isFocused = true;
      updateSpotlightStatus();
    });

    els.spotlightCarousel.addEventListener("focusout", (event) => {
      if (event.relatedTarget && els.spotlightCarousel.contains(event.relatedTarget)) return;
      carouselState.isFocused = false;
      carouselState.lastTick = performance.now();
      updateSpotlightStatus();
    });

    els.spotlightCarousel.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goToSpotlightSlide(carouselState.activeIndex - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goToSpotlightSlide(carouselState.activeIndex + 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        goToSpotlightSlide(0);
      } else if (event.key === "End") {
        event.preventDefault();
        goToSpotlightSlide(carouselState.slides.length - 1);
      }
    });

    // Touch swipe gesture support for mobile/tablet
    let touchStartX = 0;
    let touchStartY = 0;
    let isTouchTracking = false;

    const handleSwipeEnd = (endX, endY) => {
      if (!isTouchTracking) return;
      isTouchTracking = false;
      const dx = endX - touchStartX;
      const dy = endY - touchStartY;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
        goToSpotlightSlide(dx < 0 ? carouselState.activeIndex + 1 : carouselState.activeIndex - 1);
      }
    };

    if (els.spotlightViewport) {
      els.spotlightViewport.addEventListener(
        "touchstart",
        (event) => {
          if (!event.touches.length) return;
          touchStartX = event.touches[0].clientX;
          touchStartY = event.touches[0].clientY;
          isTouchTracking = true;
        },
        { passive: true }
      );

      els.spotlightViewport.addEventListener(
        "touchend",
        (event) => {
          if (!event.changedTouches.length) return;
          handleSwipeEnd(event.changedTouches[0].clientX, event.changedTouches[0].clientY);
        },
        { passive: true }
      );

      // Pointer drag/swipe fallback for mouse/pen/emulated touch devices
      els.spotlightViewport.addEventListener("pointerdown", (event) => {
        if (event.pointerType === "touch") return;
        if (event.target.closest("a, button")) return;
        touchStartX = event.clientX;
        touchStartY = event.clientY;
        isTouchTracking = true;
      });

      els.spotlightViewport.addEventListener("pointerup", (event) => {
        if (event.pointerType === "touch") return;
        handleSwipeEnd(event.clientX, event.clientY);
      });
    }

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        carouselState.lastTick = performance.now();
      }
      updateSpotlightStatus();
    });
  }

  function init() {
    cacheDom();
    if (els.currentYear) {
      els.currentYear.textContent = String(new Date().getFullYear());
    }
    initScrollAnimations();
    initNavigation();
    initTabs();
    initWorkflow();
    renderSkills();
    initProjectControls();
    initSpotlightCarousel();
    initContactForm();
    loadGithubData({ forceRefresh: false });
    initGithubAutoSync();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
