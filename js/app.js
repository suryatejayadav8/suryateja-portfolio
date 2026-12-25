(() => {
  "use strict";

  const DATA = window.PORTFOLIO_DATA;
  const GITHUB_USER = DATA.githubUsername;
  const CACHE_KEY = "suryateja_gh_cache_v1";
  const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
  const GOOGLE_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbz01jx_1Ok1MzfdQKw3j2mk7nF8aMfOB3Mw5CC8FIXrIvnVBt6UmHfZM4yAuWUhvNS6/exec";

  const state = {
    activeCategory: "All",
    searchQuery: "",
    liveReposByName: new Map(),
    allLiveRepos: [],
    profileData: null,
    githubSyncStatus: "loading" // loading | live | cached | fallback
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
    els.projectSearch = document.getElementById("projectSearch");
    els.projectsGrid = document.getElementById("projectsGrid");
    els.projectsCount = document.getElementById("projectsCount");
    els.githubSyncBanner = document.getElementById("githubSyncBanner");
    els.githubSyncText = document.getElementById("githubSyncText");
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
    els.pdfViewerShell = document.getElementById("pdfViewerShell");
    els.pdfSidebarToggle = document.getElementById("pdfSidebarToggle");
    els.pdfPrevPage = document.getElementById("pdfPrevPage");
    els.pdfNextPage = document.getElementById("pdfNextPage");
    els.pdfCurrentPage = document.getElementById("pdfCurrentPage");
    els.pdfTotalPages = document.getElementById("pdfTotalPages");
    els.pdfZoomOut = document.getElementById("pdfZoomOut");
    els.pdfZoomIn = document.getElementById("pdfZoomIn");
    els.pdfZoomLabel = document.getElementById("pdfZoomLabel");
    els.pdfFitWidth = document.getElementById("pdfFitWidth");
    els.pdfStatusText = document.getElementById("pdfStatusText");
    els.pdfThumbnailsPane = document.getElementById("pdfThumbnailsPane");
    els.pdfPagesViewport = document.getElementById("pdfPagesViewport");
    els.pdfPagesStack = document.getElementById("pdfPagesStack");
    els.resumePdfFallback = document.getElementById("resumePdfFallback");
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

  /* ---------------- GitHub REST API ---------------- */
  function readGithubCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || Date.now() - parsed.savedAt > CACHE_TTL_MS) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function writeGithubCache(profile, repos) {
    try {
      sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ savedAt: Date.now(), profile, repos })
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  async function fetchAllPublicRepos() {
    const repos = [];
    let page = 1;
    while (true) {
      const url = `https://api.github.com/users/${encodeURIComponent(
        GITHUB_USER
      )}/repos?per_page=100&page=${page}&sort=updated`;
      const response = await fetch(url, {
        headers: { Accept: "application/vnd.github+json" }
      });
      if (!response.ok) {
        throw new Error(`GitHub API returned HTTP ${response.status}`);
      }
      const batch = await response.json();
      if (!Array.isArray(batch) || batch.length === 0) break;
      repos.push(...batch);
      if (batch.length < 100) break;
      page += 1;
    }
    return repos;
  }

  async function fetchGithubProfile() {
    const url = `https://api.github.com/users/${encodeURIComponent(GITHUB_USER)}`;
    const response = await fetch(url, {
      headers: { Accept: "application/vnd.github+json" }
    });
    if (!response.ok) {
      throw new Error(`GitHub profile API returned HTTP ${response.status}`);
    }
    return response.json();
  }

  function applyGithubData(profile, repos, statusLabel) {
    state.profileData = profile || null;
    state.allLiveRepos = Array.isArray(repos) ? repos : [];
    state.liveReposByName = new Map(
      state.allLiveRepos.map((repo) => [repo.name, repo])
    );
    state.githubSyncStatus = statusLabel;

    if (els.heroRepoCount && profile && typeof profile.public_repos === "number") {
      els.heroRepoCount.textContent = `${profile.public_repos} Public Repos`;
    }

    updateSyncBanner();
    renderProjects();
    renderAllReposList();
  }

  function updateSyncBanner() {
    if (!els.githubSyncBanner || !els.githubSyncText) return;
    els.githubSyncBanner.dataset.status = state.githubSyncStatus;

    if (state.githubSyncStatus === "loading") {
      els.githubSyncText.textContent = "Syncing live repository metrics from GitHub API…";
      if (els.githubRetryBtn) els.githubRetryBtn.hidden = true;
    } else if (state.githubSyncStatus === "live" || state.githubSyncStatus === "cached") {
      const count = state.allLiveRepos.length || DATA.projects.length;
      els.githubSyncText.textContent = `Synced ${count} public repositories live from GitHub (@${GITHUB_USER}).`;
      if (els.githubRetryBtn) els.githubRetryBtn.hidden = true;
    } else {
      els.githubSyncText.textContent =
        "Showing verified repository snapshot (GitHub API rate limit or offline fallback).";
      if (els.githubRetryBtn) els.githubRetryBtn.hidden = false;
    }
  }

  async function loadGithubData(forceRefresh = false) {
    state.githubSyncStatus = "loading";
    updateSyncBanner();

    if (!forceRefresh) {
      const cached = readGithubCache();
      if (cached) {
        applyGithubData(cached.profile, cached.repos, "cached");
        return;
      }
    }

    try {
      const [profile, repos] = await Promise.all([
        fetchGithubProfile(),
        fetchAllPublicRepos()
      ]);
      writeGithubCache(profile, repos);
      applyGithubData(profile, repos, "live");
    } catch {
      applyGithubData(null, [], "fallback");
    }
  }

  /* ---------------- Projects Filtering & Rendering ---------------- */
  function getCategories() {
    const categories = ["All", "Full Stack", "Java", "DevOps & CI/CD", "Python", "Web Development", "Database"];
    return categories.map((cat) => {
      const count =
        cat === "All"
          ? DATA.projects.length
          : DATA.projects.filter((p) => p.categories.includes(cat)).length;
      return { name: cat, count };
    });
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

  function getFilteredProjects() {
    const query = state.searchQuery.trim().toLowerCase();
    return DATA.projects.filter((project) => {
      const matchesCat =
        state.activeCategory === "All" ||
        project.categories.includes(state.activeCategory);
      if (!matchesCat) return false;
      if (!query) return true;

      const haystack = [
        project.title,
        project.repoName,
        project.shortDescription,
        project.status,
        ...project.technologies,
        ...project.features,
        ...project.categories
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }

  function getMergedRepoMeta(project) {
    const live = state.liveReposByName.get(project.repoName);
    if (!live) {
      return {
        language: project.fallbackMeta.language,
        stars: project.fallbackMeta.stars,
        forks: project.fallbackMeta.forks,
        updatedAt: project.fallbackMeta.updatedAt,
        isLive: false
      };
    }
    return {
      language: live.language || project.fallbackMeta.language,
      stars: typeof live.stargazers_count === "number" ? live.stargazers_count : 0,
      forks: typeof live.forks_count === "number" ? live.forks_count : 0,
      updatedAt: live.updated_at || project.fallbackMeta.updatedAt,
      isLive: true
    };
  }

  function renderProjects(immediateReveal = false) {
    if (!els.projectsGrid) return;
    const filtered = getFilteredProjects();

    if (els.projectsCount) {
      els.projectsCount.textContent = `Showing ${filtered.length} of ${DATA.projects.length} projects`;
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
          renderProjects();
        });
      return;
    }

    els.projectsGrid.innerHTML = filtered
      .map((project, idx) => {
        const meta = getMergedRepoMeta(project);
        const topTechs = project.technologies.slice(0, 6);
        const extraTechCount = project.technologies.length - topTechs.length;
        const delayMs = (idx % 3) * 170;

        return `
          <article class="project-card reveal-item" style="--reveal-delay: ${delayMs}ms;">
            <div class="project-thumb-wrap">
              <img
                src="${escapeHtml(project.thumbnail)}"
                alt="${escapeHtml(project.thumbnailAlt)}"
                loading="lazy"
                width="640"
                height="360"
              >
              <span class="project-status-badge">${escapeHtml(project.status)}</span>
              <span class="project-cat-badge">${escapeHtml(project.category)}</span>
            </div>

            <div class="project-card-body">
              <div class="project-title-row">
                <h3>${escapeHtml(project.title)}</h3>
                <code class="project-repo-slug">${escapeHtml(project.repoName)}</code>
              </div>

              <p class="project-desc">${escapeHtml(project.shortDescription)}</p>

              <ul class="project-features">
                ${project.features
                  .map((feat) => `<li>${escapeHtml(feat)}</li>`)
                  .join("")}
              </ul>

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
                <span><i class="fa-regular fa-clock" aria-hidden="true"></i> ${escapeHtml(formatDate(meta.updatedAt))}</span>
              </div>

              <div class="project-actions">
                <a
                  href="${escapeHtml(project.githubUrl)}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn btn-outline btn-sm"
                >
                  <i class="fa-brands fa-github" aria-hidden="true"></i>
                  <span>GitHub Repository</span>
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
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  data-project-detail="${escapeHtml(project.repoName)}"
                >
                  <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
                  <span>Details</span>
                </button>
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
          href="${escapeHtml(repo.html_url)}"
          target="_blank"
          rel="noopener noreferrer"
        >
          <div class="live-repo-main">
            <strong>${escapeHtml(repo.name)}</strong>
            <span>${escapeHtml(repo.description || "Repository without GitHub summary — inspected directly in portfolio.")}</span>
          </div>
          <div class="live-repo-stats">
            <span>${escapeHtml(repo.language || "Mixed")}</span>
            <span>★ ${repo.stargazers_count ?? 0}</span>
            <span>⑂ ${repo.forks_count ?? 0}</span>
            <span>${escapeHtml(formatDate(repo.updated_at))}</span>
          </div>
        </a>
      `
      )
      .join("");
    registerRevealTargets(els.skillsGrid, false);
  }

  function openProjectModal(repoName) {
    const project = DATA.projects.find((p) => p.repoName === repoName);
    if (!project || !els.modal || !els.modalBody) return;
    const meta = getMergedRepoMeta(project);

    els.modalBody.innerHTML = `
      <div class="modal-thumb">
        <img src="${escapeHtml(project.thumbnail)}" alt="${escapeHtml(project.thumbnailAlt)}">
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
          ${project.features.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}
        </ul>
      </div>

      <div class="modal-section">
        <h4>Technologies Used</h4>
        <div class="project-tech-list">
          ${project.technologies.map((t) => `<span class="tech-tag">${escapeHtml(t)}</span>`).join("")}
        </div>
      </div>

      <div class="project-meta-row">
        <span><i class="fa-solid fa-code" aria-hidden="true"></i> Primary Language: ${escapeHtml(meta.language)}</span>
        <span><i class="fa-regular fa-star" aria-hidden="true"></i> ${meta.stars} Stars</span>
        <span><i class="fa-solid fa-code-fork" aria-hidden="true"></i> ${meta.forks} Forks</span>
        <span><i class="fa-regular fa-clock" aria-hidden="true"></i> Updated ${escapeHtml(formatDate(meta.updatedAt))}</span>
      </div>

      <div class="modal-actions">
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
    renderCategoryFilters();
    renderProjects();

    els.projectSearch?.addEventListener("input", (event) => {
      state.searchQuery = event.target.value;
      renderProjects(true);
    });

    els.githubRetryBtn?.addEventListener("click", () => loadGithubData(true));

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
  const SPOTLIGHT_TAB_LABELS = [
    "Student Management",
    "PeopleDesk EMS",
    "Mental Math Game",
    "DevOps CI/CD",
    "RoadSense Mobile"
  ];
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

  function initSpotlightCarousel() {
    if (!els.spotlightCarousel || !els.spotlightTrack || !els.spotlightTabs) return;
    const featured = DATA.projects.slice(0, 5);
    if (!featured.length) return;
    carouselState.slides = featured;

    els.spotlightTrack.innerHTML = featured
      .map((project, idx) => {
        const techs = project.technologies.slice(0, 5);
        const slideNumber = String(idx + 1).padStart(2, "0");
        const totalCount = String(featured.length).padStart(2, "0");

        return `
          <article class="spotlight-slide ${idx === 0 ? "is-active" : ""}" aria-hidden="${idx !== 0}">
            <div class="spotlight-media">
              <img
                src="${escapeHtml(project.thumbnail)}"
                alt="${escapeHtml(project.thumbnailAlt)}"
                width="1024"
                height="576"
              >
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
                <button type="button" class="btn btn-primary btn-sm" data-spotlight-detail="${escapeHtml(project.repoName)}">
                  <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
                  <span>View Project</span>
                </button>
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
        const label = SPOTLIGHT_TAB_LABELS[idx] || project.title;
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

    goToSpotlightSlide(0);
    stopSpotlightAutoplay();
    startSpotlightAutoplay();
  }

  /* ---------------- Embedded PDF.js Resume Viewer ---------------- */
  const RESUME_PDF_URL = "./assets/BOMMENA_SURYATEJA_Resume.pdf";
  const pdfState = {
    doc: null,
    currentPage: 1,
    totalPages: 1,
    zoomMode: "fit", // "fit" | "custom"
    scale: 1,
    isRendering: false,
    renderQueued: false
  };

  function updatePdfToolbar() {
    if (els.pdfCurrentPage) els.pdfCurrentPage.textContent = String(pdfState.currentPage);
    if (els.pdfTotalPages) els.pdfTotalPages.textContent = String(pdfState.totalPages);
    if (els.pdfPrevPage) els.pdfPrevPage.disabled = pdfState.currentPage <= 1;
    if (els.pdfNextPage) els.pdfNextPage.disabled = pdfState.currentPage >= pdfState.totalPages;
    if (els.pdfZoomLabel) {
      els.pdfZoomLabel.textContent =
        pdfState.zoomMode === "fit" ? "Fit" : `${Math.round(pdfState.scale * 100)}%`;
    }
    if (els.pdfFitWidth) {
      els.pdfFitWidth.classList.toggle("is-active", pdfState.zoomMode === "fit");
    }
    if (els.pdfThumbnailsPane) {
      Array.from(els.pdfThumbnailsPane.children).forEach((btn, idx) => {
        btn.classList.toggle("is-active", idx + 1 === pdfState.currentPage);
      });
    }
  }

  async function renderPdfPages() {
    if (!pdfState.doc || !els.pdfPagesStack || !els.pdfPagesViewport) return;
    if (pdfState.isRendering) {
      pdfState.renderQueued = true;
      return;
    }

    pdfState.isRendering = true;
    try {
      const viewportWidth = Math.max(260, els.pdfPagesViewport.clientWidth - 48);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      els.pdfPagesStack.innerHTML = "";

      for (let pageNum = 1; pageNum <= pdfState.totalPages; pageNum += 1) {
        const page = await pdfState.doc.getPage(pageNum);
        const baseViewport = page.getViewport({ scale: 1 });
        const fitScale = Math.min(viewportWidth / baseViewport.width, 1.55);
        const effectiveScale = pdfState.zoomMode === "fit" ? fitScale : pdfState.scale;
        if (pageNum === 1 && pdfState.zoomMode === "fit") {
          pdfState.scale = fitScale;
        }

        const renderViewport = page.getViewport({ scale: effectiveScale * dpr });
        const cssViewport = page.getViewport({ scale: effectiveScale });

        const sheet = document.createElement("div");
        sheet.className = "pdf-page-sheet";
        sheet.dataset.pageNumber = String(pageNum);

        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(renderViewport.width);
        canvas.height = Math.floor(renderViewport.height);
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;
        sheet.appendChild(canvas);
        els.pdfPagesStack.appendChild(sheet);

        const ctx = canvas.getContext("2d");
        await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;
      }

      updatePdfToolbar();
      if (els.pdfStatusText) {
        els.pdfStatusText.textContent = `${pdfState.totalPages} Page${pdfState.totalPages > 1 ? "s" : ""} · PDF Ready`;
      }
    } finally {
      pdfState.isRendering = false;
      if (pdfState.renderQueued) {
        pdfState.renderQueued = false;
        renderPdfPages();
      }
    }
  }

  async function renderPdfThumbnails() {
    if (!pdfState.doc || !els.pdfThumbnailsPane) return;
    els.pdfThumbnailsPane.innerHTML = "";
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    for (let pageNum = 1; pageNum <= pdfState.totalPages; pageNum += 1) {
      const page = await pdfState.doc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const thumbScale = 124 / baseViewport.width;
      const renderViewport = page.getViewport({ scale: thumbScale * dpr });

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `pdf-thumb-btn ${pageNum === pdfState.currentPage ? "is-active" : ""}`;
      btn.setAttribute("aria-label", `Go to page ${pageNum}`);

      const frame = document.createElement("span");
      frame.className = "pdf-thumb-frame";
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(renderViewport.width);
      canvas.height = Math.floor(renderViewport.height);
      frame.appendChild(canvas);

      const label = document.createElement("span");
      label.textContent = String(pageNum);

      btn.appendChild(frame);
      btn.appendChild(label);
      btn.addEventListener("click", () => {
        pdfState.currentPage = pageNum;
        updatePdfToolbar();
        const targetSheet = els.pdfPagesStack?.querySelector(`[data-page-number="${pageNum}"]`);
        targetSheet?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
      });

      els.pdfThumbnailsPane.appendChild(btn);

      const ctx = canvas.getContext("2d");
      await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;
    }
  }

  function enablePdfFallback() {
    if (els.pdfViewerShell) {
      const workspace = els.pdfViewerShell.querySelector(".pdf-workspace");
      const toolbar = els.pdfViewerShell.querySelector(".pdf-toolbar");
      if (workspace) workspace.hidden = true;
      if (toolbar) toolbar.hidden = true;
    }
    if (els.resumePdfFallback) {
      els.resumePdfFallback.hidden = false;
    }
  }

  async function initResumePdfViewer() {
    if (!els.pdfViewerShell || !els.pdfPagesStack) return;

    if (window.innerWidth <= 767) {
      els.pdfViewerShell.dataset.sidebar = "closed";
      els.pdfSidebarToggle?.setAttribute("aria-pressed", "false");
    }

    els.pdfSidebarToggle?.addEventListener("click", () => {
      const isOpen = els.pdfViewerShell.dataset.sidebar !== "closed";
      els.pdfViewerShell.dataset.sidebar = isOpen ? "closed" : "open";
      els.pdfSidebarToggle.setAttribute("aria-pressed", String(!isOpen));
      if (pdfState.zoomMode === "fit") {
        renderPdfPages();
      }
    });

    els.pdfPrevPage?.addEventListener("click", () => {
      if (pdfState.currentPage <= 1) return;
      pdfState.currentPage -= 1;
      updatePdfToolbar();
      els.pdfPagesStack
        ?.querySelector(`[data-page-number="${pdfState.currentPage}"]`)
        ?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    });

    els.pdfNextPage?.addEventListener("click", () => {
      if (pdfState.currentPage >= pdfState.totalPages) return;
      pdfState.currentPage += 1;
      updatePdfToolbar();
      els.pdfPagesStack
        ?.querySelector(`[data-page-number="${pdfState.currentPage}"]`)
        ?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    });

    els.pdfZoomIn?.addEventListener("click", () => {
      pdfState.zoomMode = "custom";
      pdfState.scale = Math.min(2.2, Number((pdfState.scale + 0.18).toFixed(2)));
      renderPdfPages();
    });

    els.pdfZoomOut?.addEventListener("click", () => {
      pdfState.zoomMode = "custom";
      pdfState.scale = Math.max(0.55, Number((pdfState.scale - 0.18).toFixed(2)));
      renderPdfPages();
    });

    els.pdfFitWidth?.addEventListener("click", () => {
      pdfState.zoomMode = "fit";
      renderPdfPages();
    });

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      if (pdfState.zoomMode !== "fit" || !pdfState.doc) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => renderPdfPages(), 160);
    });

    try {
      const pdfjsLib = await import("../assets/vendor/pdfjs/pdf.min.mjs");
      pdfjsLib.GlobalWorkerOptions.workerSrc = "./assets/vendor/pdfjs/pdf.worker.min.mjs";
      const loadingTask = pdfjsLib.getDocument(RESUME_PDF_URL);
      pdfState.doc = await loadingTask.promise;
      pdfState.totalPages = pdfState.doc.numPages || 1;
      pdfState.currentPage = 1;
      await Promise.all([renderPdfThumbnails(), renderPdfPages()]);
    } catch {
      enablePdfFallback();
    }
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
    initSpotlightCarousel();
    initProjectControls();
    initResumePdfViewer();
    initContactForm();
    loadGithubData(false);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
