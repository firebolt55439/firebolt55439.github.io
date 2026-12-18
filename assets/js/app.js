(function () {
  "use strict";

  const data = window.SITE_DATA;
  if (!data) return;

  const THEME_KEY = "sk-theme";
  const GH_CACHE_KEY = "sk-gh-repos-v1";
  const GH_CACHE_TTL_MS = 30 * 60 * 1000;

  const state = {
    repos: [],
    activeLang: "all",
    query: "",
  };

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInline(raw) {
    return escapeHtml(raw)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>");
  }

  function flashCopied(btn, originalLabel) {
    if (!btn) return;
    btn.textContent = "copied";
    btn.classList.add("is-copied");
    window.clearTimeout(btn._copyTimer);
    btn._copyTimer = window.setTimeout(() => {
      btn.textContent = originalLabel;
      btn.classList.remove("is-copied");
    }, 1400);
  }

  async function copyText(text, btn, originalLabel) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      flashCopied(btn, originalLabel);
    } catch {
      // Clipboard blocked in restricted context
    }
  }

  /* Theme */
  function getTheme() {
    return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  }

  function applyTheme(theme, persist) {
    const next = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", next === "light" ? "#f9f8f6" : "#0e0e0e");
    const btn = document.getElementById("theme-toggle");
    if (btn) btn.textContent = next === "dark" ? "light" : "dark";
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // Ignore storage errors
      }
    }
  }

  function toggleTheme() {
    applyTheme(getTheme() === "dark" ? "light" : "dark", true);
  }

  /* Renderers */
  function renderIntro() {
    const bioEl = document.getElementById("bio");
    const contactEl = document.getElementById("contact-row");
    const { profile } = data;

    if (bioEl) {
      bioEl.innerHTML = profile.bio.map((p) => `<p>${formatInline(p)}</p>`).join("");
    }

    if (contactEl) {
      contactEl.innerHTML = `
        <span class="email-group">
          <a class="text-link" href="mailto:${escapeHtml(profile.email)}">${escapeHtml(profile.email)}</a>
          <button type="button" class="inline-action" id="copy-email-btn">[copy]</button>
        </span>
        <a class="text-link" href="${escapeHtml(profile.githubUrl)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
        <a class="text-link" href="${escapeHtml(profile.linkedinUrl)}" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
        <span class="cv-note">CV available by request</span>
      `;
      const copyBtn = document.getElementById("copy-email-btn");
      if (copyBtn) {
        copyBtn.addEventListener("click", () => copyText(profile.email, copyBtn, "[copy]"));
      }
    }
  }

  const TIMELINE_ICONS = {
    tesla: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 5.4c3.4 0 6.8.5 9.7 1.7l-.5-1.4C18.3 4.3 15.2 3.8 12 3.8s-6.3.5-9.2 1.9l-.5 1.4C5.2 5.9 8.6 5.4 12 5.4Z"/><path d="M12 22.1 9.4 7.7c-2 .1-4.1.4-6 1.2l1.2 1.9c1.2-.5 2.4-.7 3.6-.7l3.8 12Zm0 0 2.6-14.4c2 .1 4.1.4 6 1.2l-1.2 1.9c-1.2-.5-2.4-.7-3.6-.7l-3.8 12Z"/><path d="M9.4 7.7 12 9.8l2.6-2.1c-.8-.1-1.7-.2-2.6-.2s-1.8.1-2.6.2Z"/></svg>`,
    stanford: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 2.2 6.8 8.4h2.5L5.7 13.4h2.7L4.9 18.2h6V22h2.2v-3.8h6l-3.5-4.8h2.7l-3.6-5h2.5L12 2.2Z"/></svg>`,
    databricks: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 2.3 3 7.4l9 5.1 9-5.1-9-5.1Zm0 8.5L4.5 6.6 3 7.4v2.3l9 5.1 9-5.1V7.4l-1.5-.8-7.5 4.2Zm0 4.5-7.5-4.2L3 12v2.3l9 5.1 9-5.1V12l-1.5-.9-7.5 4.2Z"/></svg>`,
    roblox: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M6.4 2.5 21.5 6.4l-3.9 15.1L2.5 17.6 6.4 2.5Zm4.6 7.3-1.2 4.6 4.6 1.2 1.2-4.6-4.6-1.2Z"/></svg>`,
    berkeley: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 1.8 9.9 6.5h4.2L12 1.8ZM9.6 7.5v13.2H7.4V22h9.2v-1.3h-2.2V7.5H9.6Zm1.4 2.2h2v2.2h-2V9.7Z"/></svg>`,
    citadel: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M3 7.5 12 3l9 4.5V9H3V7.5Zm1.8 3h2.8v8H4.8v-8Zm5.8 0h2.8v8h-2.8v-8Zm5.8 0h2.8v8h-2.8v-8ZM3 19.5h18V21H3v-1.5Z"/></svg>`,
    microsoft: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8.3" height="8.3"/><rect x="12.7" y="3" width="8.3" height="8.3"/><rect x="3" y="12.7" width="8.3" height="8.3"/><rect x="12.7" y="12.7" width="8.3" height="8.3"/></svg>`,
  };

  function renderTimeline() {
    const list = document.getElementById("timeline-list");
    if (!list || !data.timeline) return;

    list.innerHTML = data.timeline
      .map(
        (item) => `
          <div class="timeline-row">
            <div class="timeline-left">
              <span class="timeline-head">
                <span class="timeline-icon" aria-hidden="true">${TIMELINE_ICONS[item.icon] || ""}</span>
                <span class="timeline-org">${escapeHtml(item.org)}</span>
              </span>
              <span class="timeline-role">${escapeHtml(item.role)}</span>
            </div>
            <span class="timeline-period">${escapeHtml(item.period)}</span>
          </div>
        `
      )
      .join("");
  }

  function renderPapers() {
    const list = document.getElementById("papers-list");
    if (!list) return;

    list.innerHTML = data.papers
      .map(
        (paper) => `
          <div class="row">
            <div class="row-main">
              <div class="row-title">
                ${
                  paper.doiUrl
                    ? `<a href="${escapeHtml(paper.doiUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(paper.title)}</a>`
                    : escapeHtml(paper.title)
                }
              </div>
            </div>
            <div class="row-meta">
              ${paper.note ? `<span class="paper-note">${escapeHtml(paper.note)}</span>` : ""}
              <span>${escapeHtml(paper.venue)}</span>
              ${
                paper.doiUrl
                  ? `<a href="${escapeHtml(paper.doiUrl)}" target="_blank" rel="noopener noreferrer">doi ↗</a>`
                  : ""
              }
              <button type="button" class="inline-action" data-bib="${escapeHtml(paper.id)}">bibtex</button>
            </div>
          </div>
        `
      )
      .join("");

    list.querySelectorAll("[data-bib]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const paper = data.papers.find((p) => p.id === btn.dataset.bib);
        if (paper) copyText(paper.bibtex, btn, "bibtex");
      });
    });
  }

  const BUILD_ICONS = {
    metalift: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 11.5 7.5-7 7.5 7"/><path d="M12 12.2 17 17l-5 4.8L7 17l5-4.8Z" fill="currentColor" stroke="none"/></svg>`,
    pronghorn: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21v-4.5"/><path d="M12 16.5C8 15.5 5 12.5 5 8V3.5"/><path d="M12 16.5c4-1 7-4 7-8.5V3.5"/><path d="M5 10.5 8.5 8"/><path d="M19 10.5 15.5 8"/></svg>`,
    hare: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M8.5 2.2c1.1 0 2.1 2.2 2.4 6.1l1 .1c1-3.8 2.4-6.2 3.5-6.1 1 .1.7 3.4-.2 7.2 2.5 1.1 4.1 3.3 4.1 5.9 0 3.2-2.6 5.6-6.2 5.6H8.6c-2.8 0-4.9-1.8-4.9-4.2 0-1.6.9-2.9 2.4-3.7-.2-.8-.3-1.6-.3-2.5 0-4.6 1.3-8.4 2.7-8.4Zm4.8 11.3a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>`,
    chess: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M6.2 20.5h11.6v-2H6.2v2Zm1.5-3.2h8.8l-.6-2.4c1.3-1.2 2.1-3.1 2.1-5.2 0-3.2-2.1-5.5-5.3-5.9l-1-1.9-1.7 1.2-2.2-.4.2 1.8L5.4 8.7l1.8 2.1 2.7-.8-.4 1.6c-1.1 1-1.8 2.4-1.8 4.1v1.6Zm4.2-10.7a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7Z"/></svg>`,
    diff: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.8 5.7c1.2-1.1 2.6-1.7 4.2-1.7 3.2 0 5.3 2.5 5.3 6.8 0 5-2.6 9.2-6.7 9.2-2.7 0-4.6-1.7-4.6-4.3 0-2.8 2-5 4.8-5 2 0 3.7.9 4.7 2.4"/></svg>`,
    dreamrl: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M14.8 3.2a8.8 8.8 0 1 0 6 14.9 7.2 7.2 0 0 1-8.8-9.5 7.2 7.2 0 0 1 2.8-5.4Z"/><circle cx="17.8" cy="6.8" r="2"/></svg>`,
  };

  function renderHighlights() {
    const list = document.getElementById("highlights-list");
    if (!list) return;

    list.innerHTML = data.highlights
      .map(
        (item) => `
          <div class="row">
            <div class="row-main build-main">
              <span class="build-icon" aria-hidden="true">${BUILD_ICONS[item.icon] || ""}</span>
              <div class="build-body">
                <div class="row-title">
                  ${
                    item.url
                      ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.name)}</a>`
                      : escapeHtml(item.name)
                  }
                </div>
                <div class="row-desc">${escapeHtml(item.description)}</div>
              </div>
            </div>
            <div class="row-meta">
              <span>${escapeHtml(item.meta)}</span>
              ${
                item.codeUrl
                  ? `<a href="${escapeHtml(item.codeUrl)}" target="_blank" rel="noopener noreferrer">src ↗</a>`
                  : item.url
                  ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">↗</a>`
                  : ""
              }
            </div>
          </div>
        `
      )
      .join("");
  }

  /* Open Source index */
  function normalizeRepos(rawList) {
    const overrides = data.repoOverrides || {};
    return (Array.isArray(rawList) ? rawList : [])
      .filter((r) => {
        if (!r || r.fork || !r.name) return false;
        const lower = r.name.toLowerCase();
        if (lower.includes("fanfic") || lower === "audiocatcher" || lower === "hackmit2021") return false;
        return !(overrides[r.name] && overrides[r.name].hide);
      })
      .map((r) => {
        const ov = overrides[r.name] || {};
        const year = r.pushed_at ? String(r.pushed_at).slice(0, 4) : "";
        const liveUrl =
          ov.url ||
          (r.has_pages
            ? `https://skohli.dev/${encodeURIComponent(r.name)}`
            : r.homepage && /^https?:\/\//i.test(r.homepage)
            ? r.homepage
            : null);
        return {
          rawName: r.name,
          name: ov.name || r.name,
          description: r.description || "",
          language: r.language || "Other",
          stars: Number(r.stargazers_count) || 0,
          pushedAt: r.pushed_at || "",
          year,
          url: liveUrl || r.html_url || `${data.profile.githubUrl}/${r.name}`,
        };
      })
      .sort((a, b) => String(b.pushedAt).localeCompare(String(a.pushedAt)));
  }

  function renderLangTabs() {
    const container = document.getElementById("lang-tabs");
    if (!container) return;

    const counts = new Map();
    for (const r of state.repos) {
      counts.set(r.language, (counts.get(r.language) || 0) + 1);
    }
    const langs = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 6)
      .map(([lang]) => lang);

    const tabs = ["all", ...langs];
    container.innerHTML = tabs
      .map((lang) => {
        const active = state.activeLang === lang;
        return `<button type="button" class="lang-tab${active ? " is-active" : ""}" data-lang="${escapeHtml(lang)}">${escapeHtml(lang.toLowerCase())}</button>`;
      })
      .join("");

    container.querySelectorAll("[data-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeLang = btn.dataset.lang;
        renderLangTabs();
        renderRepoList();
      });
    });
  }

  function renderRepoList() {
    const list = document.getElementById("repo-list");
    const empty = document.getElementById("repo-empty");
    if (!list || !empty) return;

    const q = state.query.trim().toLowerCase();
    const filtered = state.repos.filter((r) => {
      if (state.activeLang !== "all" && r.language !== state.activeLang) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.rawName.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.language.toLowerCase().includes(q)
      );
    });

    if (!filtered.length) {
      list.innerHTML = "";
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    list.innerHTML = filtered
      .map(
        (r) => `
          <div class="repo-row">
            <div class="repo-left">
              <a class="repo-name" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.name)}</a>
              ${r.description ? `<span class="repo-desc">${escapeHtml(r.description)}</span>` : ""}
            </div>
            <div class="repo-right">
              ${r.stars > 0 ? `<span>★ ${r.stars}</span>` : ""}
              <span>${escapeHtml(r.language.toLowerCase())}</span>
              ${r.year ? `<span>${escapeHtml(r.year)}</span>` : ""}
            </div>
          </div>
        `
      )
      .join("");
  }

  async function loadRepos() {
    const statusEl = document.getElementById("repo-status");
    const apply = (raw, label) => {
      state.repos = normalizeRepos(raw);
      if (statusEl) statusEl.textContent = label;
      renderLangTabs();
      renderRepoList();
    };

    try {
      const cached = localStorage.getItem(GH_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed.repos) && Date.now() - parsed.timestamp < GH_CACHE_TTL_MS) {
          apply(parsed.repos, `cached · ${normalizeRepos(parsed.repos).length}`);
          return;
        }
      }
    } catch {
      // Ignore cache read error
    }

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), 6000) : null;

    try {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(data.profile.githubUsername)}/repos?per_page=100&sort=pushed`,
        {
          headers: { Accept: "application/vnd.github+json" },
          signal: controller ? controller.signal : undefined,
        }
      );
      if (timer) window.clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!Array.isArray(json)) throw new Error("Invalid payload");
      try {
        localStorage.setItem(GH_CACHE_KEY, JSON.stringify({ timestamp: Date.now(), repos: json }));
      } catch {
        // Ignore storage write error
      }
      apply(json, `live · ${normalizeRepos(json).length}`);
    } catch {
      if (timer) window.clearTimeout(timer);
      const fallback = data.fallbackRepos || [];
      apply(fallback, `snapshot · ${normalizeRepos(fallback).length}`);
    }
  }

  /* Interactions & keyboard shortcuts */
  function bindEvents() {
    const themeBtn = document.getElementById("theme-toggle");
    if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

    const filterInput = document.getElementById("repo-filter");
    if (filterInput) {
      filterInput.addEventListener("input", (e) => {
        state.query = e.target.value;
        renderRepoList();
      });
      filterInput.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          state.query = "";
          filterInput.value = "";
          renderRepoList();
          filterInput.blur();
        }
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;

      const key = e.key.toLowerCase();
      if (key === "t") {
        e.preventDefault();
        toggleTheme();
      } else if (key === "c") {
        e.preventDefault();
        const btn = document.getElementById("copy-email-btn");
        copyText(data.profile.email, btn, "[copy]");
      } else if (e.key === "/") {
        e.preventDefault();
        if (filterInput) {
          filterInput.scrollIntoView({ behavior: "smooth", block: "center" });
          filterInput.focus();
        }
      }
    });
  }

  function init() {
    applyTheme(getTheme(), false);
    renderIntro();
    renderTimeline();
    renderPapers();
    renderHighlights();
    bindEvents();
    loadRepos();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
