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
    timelineExpanded: false,
    recognitionsExpanded: false,
    highlightsExpanded: false,
    openTimelineDetails: new Set(),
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
    if (btn) {
      const label = next === "dark" ? "Switch to light theme" : "Switch to dark theme";
      btn.setAttribute("aria-label", label);
      btn.setAttribute("title", label);
    }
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
      const tipText = data.profile.digitalOptimusTip;
      bioEl.innerHTML = profile.bio
        .map((p) => {
          let html = formatInline(p);
          if (tipText) {
            html = html.replace(
              "<strong>Digital Optimus</strong>",
              `<span class="easter-tip" tabindex="0" role="note" aria-label="Digital Optimus (${escapeHtml(tipText)})" data-tip="${escapeHtml(tipText)}"><strong>Digital Optimus</strong></span>`
            );
          }
          if (profile.alphaxivUrl) {
            html = html.replace(
              "<strong>alphaXiv</strong>",
              `<a class="text-link bio-link" href="${escapeHtml(profile.alphaxivUrl)}" target="_blank" rel="noopener noreferrer"><strong>alphaXiv</strong></a>`
            );
          }
          return `<p>${html}</p>`;
        })
        .join("");
    }

    if (contactEl) {
      contactEl.innerHTML = `
        <span class="email-group">
          <a class="text-link" href="mailto:${escapeHtml(profile.email)}">${escapeHtml(profile.email)}</a>
          <button type="button" class="inline-action" id="copy-email-btn">[copy]</button>
        </span>
        <a class="text-link" href="${escapeHtml(profile.githubUrl)}" target="_blank" rel="me noopener noreferrer">GitHub ↗</a>
        <a class="text-link" href="${escapeHtml(profile.linkedinUrl)}" target="_blank" rel="me noopener noreferrer">LinkedIn ↗</a>
        <a class="text-link" href="${escapeHtml(profile.scholarUrl)}" target="_blank" rel="me noopener noreferrer">Scholar ↗</a>
        <a class="cv-note header-link" href="mailto:${escapeHtml(profile.email)}?subject=CV%20Request">CV available on request</a>
      `;
      const copyBtn = document.getElementById("copy-email-btn");
      if (copyBtn) {
        copyBtn.addEventListener("click", () => copyText(profile.email, copyBtn, "[copy]"));
      }
    }
  }

  const TIMELINE_ICONS = {
    tesla: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 5.4c3.4 0 6.8.5 9.7 1.7l-.5-1.4C18.3 4.3 15.2 3.8 12 3.8s-6.3.5-9.2 1.9l-.5 1.4C5.2 5.9 8.6 5.4 12 5.4Z"/><path d="M12 22.1 9.4 7.7c-2 .1-4.1.4-6 1.2l1.2 1.9c1.2-.5 2.4-.7 3.6-.7l3.8 12Zm0 0 2.6-14.4c2 .1 4.1.4 6 1.2l-1.2 1.9c-1.2-.5-2.4-.7-3.6-.7l-3.8 12Z"/><path d="M9.4 7.7 12 9.8l2.6-2.1c-.8-.1-1.7-.2-2.6-.2s-1.8.1-2.6.2Z"/></svg>`,
    xai: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M3.8 9.2h3.1l2.8 4.1-1.5 2.2-4.4-6.3Z"/><path d="M16.8 3.2h3.1L8.2 20.8H5.1L16.8 3.2Z"/><path d="M17.1 10.8h2.8v10h-2.8v-10Z"/></svg>`,
    stanford: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 2.2 6.8 8.4h2.5L5.7 13.4h2.7L4.9 18.2h6V22h2.2v-3.8h6l-3.5-4.8h2.7l-3.6-5h2.5L12 2.2Z"/></svg>`,
    databricks: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 2.3 3 7.4l9 5.1 9-5.1-9-5.1Zm0 8.5L4.5 6.6 3 7.4v2.3l9 5.1 9-5.1V7.4l-1.5-.8-7.5 4.2Zm0 4.5-7.5-4.2L3 12v2.3l9 5.1 9-5.1V12l-1.5-.9-7.5 4.2Z"/></svg>`,
    roblox: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M6.4 2.5 21.5 6.4l-3.9 15.1L2.5 17.6 6.4 2.5Zm4.6 7.3-1.2 4.6 4.6 1.2 1.2-4.6-4.6-1.2Z"/></svg>`,
    berkeley: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 1.8 9.9 6.5h4.2L12 1.8ZM9.6 7.5v13.2H7.4V22h9.2v-1.3h-2.2V7.5H9.6Zm1.4 2.2h2v2.2h-2V9.7Z"/></svg>`,
    citadel: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M3 7.5 12 3l9 4.5V9H3V7.5Zm1.8 3h2.8v8H4.8v-8Zm5.8 0h2.8v8h-2.8v-8Zm5.8 0h2.8v8h-2.8v-8ZM3 19.5h18V21H3v-1.5Z"/></svg>`,
    microsoft: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="8.3" height="8.3"/><rect x="12.7" y="3" width="8.3" height="8.3"/><rect x="3" y="12.7" width="8.3" height="8.3"/><rect x="12.7" y="12.7" width="8.3" height="8.3"/></svg>`,
    llnl: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/><ellipse cx="12" cy="12" rx="9.2" ry="3.8"/><ellipse cx="12" cy="12" rx="9.2" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.2" ry="3.8" transform="rotate(120 12 12)"/></svg>`,
    nutanix: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M2.8 5.2h4.1l5.1 5.1 5.1-5.1h4.1l-7.1 6.8 7.1 6.8h-4.1L12 13.7l-5.1 5.1H2.8L9.9 12 2.8 5.2Z"/></svg>`,
    alphaxiv: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.2 6.8c-1.4 3.4-3.1 6.8-5.1 9.2-1.4 1.6-2.9 2.4-4.7 2.4-2.8 0-4.8-2.3-4.8-5.6 0-3.5 2.2-6 5.2-6 2.1 0 3.7 1.3 4.8 4.4l1.1 3.2c.6 1.8 1.5 3.1 2.7 3.8"/></svg>`,
    skylab: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.2 18.2H7.1a4.1 4.1 0 0 1-.8-8.1A5.2 5.2 0 0 1 16.5 8.8a3.8 3.8 0 0 1 .7 9.4Z"/><path d="M4.5 6.8A9 9 0 0 1 12 3.4a9 9 0 0 1 5.2 1.6"/></svg>`,
    riselab: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><rect x="4" y="14" width="3.5" height="6.5" rx="0.8"/><rect x="10.25" y="9.5" width="3.5" height="11" rx="0.8"/><rect x="16.5" y="4.5" width="3.5" height="16" rx="0.8"/></svg>`,
    launchpad: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4.2c3-.8 5.2-.8 5.2-.8s0 2.2-.8 5.2c-.8 2.9-3.1 5.6-6.2 7.8l-4.9-4.9c2.2-3.1 4.9-5.4 7.7-6.3Z"/><path d="m7.8 11.3-3.5.7 2.2 2.2"/><path d="m12.7 16.2-.7 3.5-2.2-2.2"/><circle cx="14.6" cy="9.4" r="1.4" fill="currentColor" stroke="none"/></svg>`,
    harker: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8 4.8 5.6v6.2c0 4.6 3.1 8 7.2 9.4 4.1-1.4 7.2-4.8 7.2-9.4V5.6L12 2.8Z"/><path d="M12 7v8.5M8.5 11.2h7"/></svg>`,
    relentlo: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 17.5 8.5 7l4.5 7.5 3.5-5 4 8"/></svg>`,
    enabletech: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 6.2 12 6.2 21.5 12 21.5 12 18 17.8 12 17.8 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.7"/></svg>`,
    realization: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M7.5 16V8.5h3.2a2 2 0 0 1 0 4H7.5M10.2 12.5 12 16"/><path d="M13.5 11h3.5l-3.5 5h3.5"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4.5a2 2 0 0 0 2 2.8M17 6h2.5a2 2 0 0 1-2 2.8"/><path d="M12 14v4M8.5 20h7"/></svg>`,
    code: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/><path d="m14 4-4 16"/></svg>`,
    belt: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5h18"/><path d="M3 13.5h18"/><rect x="10" y="9.2" width="4" height="5.6" rx="0.8" fill="currentColor" stroke="none"/><path d="m10.5 14.8-3 5.2M13.5 14.8l3 5.2"/></svg>`,
    award: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="9" r="5.5"/><path d="M8.5 13.8 7 21l5-2.5L17 21l-1.5-7.2"/></svg>`,
  };

  function renderTimeline(animateAdded) {
    const list = document.getElementById("timeline-list");
    const toggle = document.getElementById("timeline-toggle");
    if (!list || !data.timeline) return;

    const extraCount = data.timeline.filter((i) => i.expandedOnly).length;
    if (toggle) {
      toggle.innerHTML = state.timelineExpanded
        ? `compact <span class="expand-caret" aria-hidden="true">▴</span>`
        : `expand <span class="expand-count">+${extraCount}</span> <span class="expand-caret" aria-hidden="true">▾</span>`;
      toggle.setAttribute("aria-expanded", String(state.timelineExpanded));
    }

    const visible = data.timeline.filter((i) => state.timelineExpanded || !i.expandedOnly);
    let addedIdx = 0;

    const renderOrg = (item) => {
      if (item.partnerIcon && item.org.includes(" × ")) {
        const [first, second] = item.org.split(" × ");
        return `<span class="timeline-org timeline-org-pair"><span>${escapeHtml(first)}</span><span class="org-sep">×</span><span class="timeline-icon-inline" aria-hidden="true">${TIMELINE_ICONS[item.partnerIcon] || ""}</span><span>${escapeHtml(second)}</span></span>`;
      }
      return `<span class="timeline-org">${escapeHtml(item.org)}</span>`;
    };

    list.innerHTML = visible
      .map((item) => {
        const isNew = Boolean(animateAdded && item.expandedOnly);
        const hasDetails = Array.isArray(item.details) && item.details.length > 0;
        const isOpen = hasDetails && state.openTimelineDetails.has(item.org);
        const classes = ["timeline-row"];
        if (isNew) classes.push("is-newly-expanded");
        if (hasDetails) classes.push("is-expandable");
        const styleAttr = isNew ? ` style="--delay:${addedIdx++ * 28}ms"` : "";
        const expandAttrs = hasDetails
          ? ` tabindex="0" role="button" aria-expanded="${isOpen}" data-detail-key="${escapeHtml(item.org)}"`
          : "";
        const teaserHtml = hasDetails
          ? `<div class="timeline-teaser"${isOpen ? " hidden" : ""}><span class="timeline-caret" aria-hidden="true"><svg viewBox="0 0 12 12" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M3.5 2 9.5 6 3.5 10Z"/></svg></span><span>${escapeHtml(item.teaser || "details")}</span></div>`
          : "";
        const detailsHtml = hasDetails
          ? `<div class="timeline-details"${isOpen ? "" : " hidden"}><span class="timeline-details-caret" aria-hidden="true"><svg viewBox="0 0 12 12" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M2 3.5h8L6 9.5Z"/></svg></span>${item.details
              .map((d) => {
                const body = Array.isArray(d.lines)
                  ? d.lines.map((line) => escapeHtml(line)).join("<br>")
                  : escapeHtml(d.text);
                return `<div class="timeline-detail-line"><span class="timeline-detail-label">${escapeHtml(d.label)}</span><span class="timeline-detail-body">${body}</span></div>`;
              })
              .join("")}</div>`
          : "";
        return `
          <div class="${classes.join(" ")}"${styleAttr}${expandAttrs}>
            <div class="timeline-left">
              <span class="timeline-head">
                <span class="timeline-icon" aria-hidden="true">${TIMELINE_ICONS[item.icon] || ""}</span>
                ${renderOrg(item)}
              </span>
              <span class="timeline-role">${
                item.tip
                  ? `<span class="easter-tip" tabindex="0" role="note" aria-label="${escapeHtml(item.role)} (${escapeHtml(item.tip)})" data-tip="${escapeHtml(item.tip)}">${escapeHtml(item.role)}</span>`
                  : escapeHtml(item.role)
              }</span>
            </div>
            <span class="timeline-period">${escapeHtml(item.period)}</span>
            ${teaserHtml}
            ${detailsHtml}
          </div>
        `;
      })
      .join("");

    list.querySelectorAll("[data-detail-key]").forEach((row) => {
      const toggleRow = () => {
        const key = row.dataset.detailKey;
        const teaserEl = row.querySelector(".timeline-teaser");
        const detailsEl = row.querySelector(".timeline-details");
        if (!key || !detailsEl) return;
        const willOpen = !state.openTimelineDetails.has(key);
        if (willOpen) {
          state.openTimelineDetails.add(key);
          if (teaserEl) teaserEl.hidden = true;
          detailsEl.hidden = false;
          detailsEl.classList.remove("is-opening");
          void detailsEl.offsetWidth;
          detailsEl.classList.add("is-opening");
        } else {
          state.openTimelineDetails.delete(key);
          detailsEl.hidden = true;
          detailsEl.classList.remove("is-opening");
          if (teaserEl) teaserEl.hidden = false;
        }
        row.setAttribute("aria-expanded", String(willOpen));
      };
      row.addEventListener("click", (e) => {
        if (e.target && e.target.closest("a, button")) return;
        toggleRow();
      });
      row.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          if (e.target && e.target.closest("a, button")) return;
          e.preventDefault();
          toggleRow();
        }
      });
    });
  }

  function renderTeaching() {
    const list = document.getElementById("teaching-list");
    const note = document.getElementById("teaching-note");
    if (note && Array.isArray(data.teachingAwards)) {
      note.innerHTML = data.teachingAwards
        .map(
          (a) =>
            `<a class="header-link" href="${escapeHtml(a.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(a.label)} ↗</a>`
        )
        .join(" · ");
    }
    if (!list || !data.teaching) return;

    list.innerHTML = data.teaching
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

  function renderRecognitions(animateAdded) {
    const list = document.getElementById("recognitions-list");
    const toggle = document.getElementById("recognitions-toggle");
    if (!list || !data.recognitions) return;

    const extraCount = data.recognitions.filter((i) => i.expandedOnly).length;
    if (toggle) {
      toggle.innerHTML = state.recognitionsExpanded
        ? `compact <span class="expand-caret" aria-hidden="true">▴</span>`
        : `expand <span class="expand-count">+${extraCount}</span> <span class="expand-caret" aria-hidden="true">▾</span>`;
      toggle.setAttribute("aria-expanded", String(state.recognitionsExpanded));
    }

    const visible = data.recognitions.filter(
      (i) => state.recognitionsExpanded || !i.expandedOnly
    );
    let addedIdx = 0;

    list.innerHTML = visible
      .map((item) => {
        const isNew = Boolean(animateAdded && item.expandedOnly);
        const animAttrs = isNew
          ? ` class="timeline-row is-newly-expanded" style="--delay:${addedIdx++ * 28}ms"`
          : ` class="timeline-row"`;
        return `
          <div${animAttrs}>
            <div class="timeline-left">
              <span class="timeline-head">
                <span class="timeline-icon" aria-hidden="true">${TIMELINE_ICONS[item.icon] || ""}</span>
                <span class="timeline-org">${
                  item.url
                    ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>`
                    : escapeHtml(item.title)
                }</span>
              </span>
              <span class="timeline-role">${escapeHtml(item.detail)}</span>
            </div>
            <span class="timeline-period">${escapeHtml(item.period)}</span>
          </div>
        `;
      })
      .join("");
  }

  function renderPapers() {
    const list = document.getElementById("papers-list");
    if (!list) return;

    const PAPER_ICONS = {
      pronghorn: BUILD_ICONS.pronghorn,
      metalift: BUILD_ICONS.metalift,
      groups: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8.5" r="2.6"/><circle cx="16.2" cy="9.5" r="2.1"/><path d="M3.8 18.8c0-2.7 2.3-4.6 5.2-4.6s5.2 1.9 5.2 4.6"/><path d="M15.2 14.3c2.4.2 4.4 1.8 4.4 4.1"/></svg>`,
      hotstart: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.6 2.8c.4 3.1-1.3 5-2.6 6.4-1.2 1.3-2.5 2.7-2.5 5.2a4.5 4.5 0 0 0 9 0c0-2.2-1.1-3.8-2.3-5.1-.3 1.4-1.1 2.2-2.2 2.4 1.2-2.5 1.7-5.5.6-8.9Z"/></svg>`,
    };

    list.innerHTML = data.papers
      .map(
        (paper) => `
          <div class="row">
            <div class="row-main build-main">
              <span class="build-icon" aria-hidden="true">${PAPER_ICONS[paper.icon] || ""}</span>
              <div class="build-body">
                <div class="row-title">
                  ${
                    paper.doiUrl
                      ? `<a href="${escapeHtml(paper.doiUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(paper.title)}</a>`
                      : escapeHtml(paper.title)
                  }
                </div>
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
    signify: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 11.2V6a1.4 1.4 0 0 0-2.8 0v4.2"/><path d="M15.2 9.8V4.4a1.4 1.4 0 0 0-2.8 0v5.4"/><path d="M12.4 9.8V5.2a1.4 1.4 0 0 0-2.8 0v6.2"/><path d="M9.6 11.4V7.6a1.4 1.4 0 0 0-2.8 0v6.1a6.4 6.4 0 0 0 6.4 6.4c3 0 5.3-1.8 6.1-4.8l.9-3.2a1.4 1.4 0 0 0-2.2-1.5"/></svg>`,
  };

  function renderHighlights(animateAdded) {
    const list = document.getElementById("highlights-list");
    const toggle = document.getElementById("highlights-toggle");
    if (!list || !data.highlights) return;

    const extraCount = data.highlights.filter((i) => i.expandedOnly).length;
    if (toggle) {
      toggle.innerHTML = state.highlightsExpanded
        ? `compact <span class="expand-caret" aria-hidden="true">▴</span>`
        : `expand <span class="expand-count">+${extraCount}</span> <span class="expand-caret" aria-hidden="true">▾</span>`;
      toggle.setAttribute("aria-expanded", String(state.highlightsExpanded));
    }

    const visible = data.highlights.filter((i) => state.highlightsExpanded || !i.expandedOnly);
    let addedIdx = 0;

    list.innerHTML = visible
      .map((item) => {
        const isNew = Boolean(animateAdded && item.expandedOnly);
        const animAttrs = isNew
          ? ` class="row is-newly-expanded" style="--delay:${addedIdx++ * 36}ms"`
          : ` class="row"`;
        return `
          <div${animAttrs}>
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
        `;
      })
      .join("");
  }

  /* Open Source index */
  function getRepoOverride(rawName) {
    const overrides = data.repoOverrides || {};
    if (overrides[rawName]) return overrides[rawName];
    const lower = String(rawName || "").toLowerCase();
    for (const [k, v] of Object.entries(overrides)) {
      if (k.toLowerCase() === lower) return v;
    }
    return {};
  }

  function normalizeRepos(rawList) {
    return (Array.isArray(rawList) ? rawList : [])
      .filter((r) => {
        if (!r || r.fork || !r.name) return false;
        const lower = r.name.toLowerCase();
        if (lower.includes("fanfic") || lower === "audiocatcher" || lower === "hackmit2021") return false;
        const ov = getRepoOverride(r.name);
        return !ov.hide;
      })
      .map((r) => {
        const ov = getRepoOverride(r.name);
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
          description: ov.description || r.description || "",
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

  const REPO_ICONS = {
    terminal: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7.5 10 3 2.5-3 2.5"/><path d="M12.5 15h4"/></svg>`,
    catan: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2.5 16.3 5 16.3 10 12 12.5 7.7 10 7.7 5"/><polygon points="7.7 10 12 12.5 12 17.5 7.7 20 3.4 17.5 3.4 12.5"/><polygon points="16.3 10 20.6 12.5 20.6 17.5 16.3 20 12 17.5 12 12.5"/></svg>`,
    choke: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5h4.5l4.5 4.2h9"/><path d="M3 17.5h4.5l4.5-4.2h9"/><path d="M13 6.5v11" stroke-dasharray="1.8 2.2"/><path d="m18.5 8.5 2.5 2.2-2.5 2.2"/></svg>`,
    wordle: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><rect x="3.2" y="3.2" width="5" height="5" rx="0.8"/><rect x="9.5" y="3.2" width="5" height="5" rx="0.8" fill="currentColor"/><rect x="15.8" y="3.2" width="5" height="5" rx="0.8"/><rect x="3.2" y="9.5" width="5" height="5" rx="0.8" fill="currentColor"/><rect x="9.5" y="9.5" width="5" height="5" rx="0.8"/><rect x="15.8" y="9.5" width="5" height="5" rx="0.8" fill="currentColor"/><rect x="3.2" y="15.8" width="5" height="5" rx="0.8"/><rect x="9.5" y="15.8" width="5" height="5" rx="0.8"/><rect x="15.8" y="15.8" width="5" height="5" rx="0.8" fill="currentColor"/></svg>`,
    katana: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 3.5c-4.5 1.8-8.2 5.4-11.2 10.2"/><path d="m7.2 11.8 5 5"/><path d="M8.8 14.2 3.8 19.2"/><path d="m4.8 20.2-1-1"/></svg>`,
    airplay: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-1"/><polygon points="12 14.5 17 20.5 7 20.5 12 14.5" fill="currentColor" stroke="none"/></svg>`,
    hangman: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20.5h16"/><path d="M7.5 20.5V4h9v3"/><circle cx="16.5" cy="9.5" r="2.2"/><path d="M16.5 11.7v4.2"/><path d="M14.2 13.5h4.6"/></svg>`,
    workers: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="5.5" r="2.3"/><circle cx="6" cy="18" r="2.3"/><circle cx="18" cy="18" r="2.3"/><path d="M12 7.8v4.2"/><path d="M12 12 6 15.7"/><path d="m12 12 6 3.7"/></svg>`,
    vm: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.6"/><path d="M9.5 10.2h5M9.5 13.8h5"/><path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3"/></svg>`,
    cloud: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19H7a4.5 4.5 0 0 1-.8-8.9A5.5 5.5 0 0 1 16.9 8.5 4.2 4.2 0 0 1 17.5 19Z"/></svg>`,
    maze: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><path d="M8.5 3.5v7h7v-3"/><path d="M3.5 14.5h9v6"/><path d="M16.5 14.5h4"/></svg>`,
    radar: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`,
    tank: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="13.5" y="9.8" width="7.5" height="4.4" rx="0.8" fill="currentColor" stroke="none"/><circle cx="9.8" cy="12" r="5.6" fill="currentColor" stroke="none"/><circle cx="9.8" cy="12" r="2.2" fill="var(--bg)" stroke="none"/></svg>`,
    film: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7.5 4v16M16.5 4v16M3 9h4.5M3 15h4.5M16.5 9H21M16.5 15H21"/></svg>`,
    spark: `<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 2.5 14.4 9.6 21.5 12l-7.1 2.4L12 21.5l-2.4-7.1L2.5 12l7.1-2.4L12 2.5Z"/></svg>`,
    phone: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="2.8" width="11" height="18.4" rx="2"/><path d="M10.5 18h3"/></svg>`,
    fallback: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/><path d="m14 4-4 16"/></svg>`,
  };

  function getRepoIcon(rawName) {
    const key = String(rawName || "").toLowerCase();
    const map = {
      "language-compiler": BUILD_ICONS.hare,
      "sce-chess": BUILD_ICONS.chess,
      "symbolic-differentiator": BUILD_ICONS.diff,
      "firebolt55439.github.io": REPO_ICONS.terminal,
      catan: REPO_ICONS.catan,
      "cs244-choke-replication": REPO_ICONS.choke,
      "crustacean-wordle": REPO_ICONS.wordle,
      katana: REPO_ICONS.katana,
      libairplay: REPO_ICONS.airplay,
      "airplay-hangman": REPO_ICONS.hangman,
      subworkers: REPO_ICONS.workers,
      svm: REPO_ICONS.vm,
      cloudytabs: REPO_ICONS.cloud,
      "maze-generator": REPO_ICONS.maze,
      "battleboat-online": REPO_ICONS.radar,
      "php-battleship": REPO_ICONS.radar,
      "diep.io-protocol": REPO_ICONS.tank,
      gomovies: REPO_ICONS.film,
      "trivia-oracle": REPO_ICONS.spark,
      "ios-hangman": REPO_ICONS.phone,
    };
    return map[key] || REPO_ICONS.fallback;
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
              <span class="repo-head">
                <span class="repo-icon" aria-hidden="true">${getRepoIcon(r.rawName)}</span>
                <a class="repo-name" href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(r.name)}</a>
              </span>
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

  function formatTimeAgo(isoString) {
    const ms = Date.parse(isoString);
    if (!Number.isFinite(ms)) return "";
    const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diffSec < 45) return "just now";
    if (diffSec < 90) return "a minute ago";
    const diffMin = Math.round(diffSec / 60);
    if (diffSec < 45 * 60) return `${diffMin} minutes ago`;
    if (diffSec < 90 * 60) return "an hour ago";
    const diffHr = Math.round(diffSec / 3600);
    if (diffSec < 22 * 3600) return `${diffHr} hours ago`;
    if (diffSec < 36 * 3600) return "a day ago";
    const diffDay = Math.round(diffSec / 86400);
    if (diffSec < 26 * 86400) return `${diffDay} days ago`;
    if (diffSec < 45 * 86400) return "a month ago";
    const diffMo = Math.round(diffSec / (30 * 86400));
    if (diffSec < 320 * 86400) return `${diffMo} months ago`;
    if (diffSec < 548 * 86400) return "a year ago";
    return `${Math.round(diffSec / (365 * 86400))} years ago`;
  }

  function updateSiteTimestamp(rawList) {
    const el = document.getElementById("site-updated");
    if (!el) return;
    const findSiteRepo = (list) =>
      (Array.isArray(list) ? list : []).find(
        (r) => r && r.name && r.name.toLowerCase() === "firebolt55439.github.io"
      );
    const repo = findSiteRepo(rawList) || findSiteRepo(data.fallbackRepos);
    const pushedAt = repo && repo.pushed_at;
    const rel = pushedAt ? formatTimeAgo(pushedAt) : "";
    if (!rel) return;
    el.textContent = ` · updated ${rel}`;
    const exact = new Date(Date.parse(pushedAt)).toUTCString();
    el.setAttribute("title", exact);
  }

  async function loadRepos() {
    const statusEl = document.getElementById("repo-status");
    const apply = (raw, label) => {
      state.repos = normalizeRepos(raw);
      if (statusEl) statusEl.textContent = label;
      updateSiteTimestamp(raw);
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

  function renderForbiddenArchives() {
    const toggle = document.getElementById("archives-toggle");
    const panel = document.getElementById("archives-panel");
    const intro = document.getElementById("archives-intro");
    const count = document.getElementById("archives-count");
    const scroll = document.getElementById("archives-scroll");
    const archives = data.forbiddenArchives;
    if (!toggle || !panel || !scroll || !archives) return;

    const heading = document.getElementById("archives-heading");
    if (intro) intro.textContent = archives.intro || "";
    const items = Array.isArray(archives.items) ? archives.items : [];
    const baseCountText = `${items.length} relics`;
    if (count) count.textContent = baseCountText;

    scroll.innerHTML = items
      .map(
        (item) => `
          <div class="archive-row">
            <div class="archive-main">
              <span class="archive-name">${escapeHtml(item.name)}</span>
              <span class="archive-desc">${escapeHtml(item.description)}</span>
            </div>
            <span class="archive-meta">${escapeHtml(item.lang)} · ${escapeHtml(item.year)}</span>
          </div>
        `
      )
      .join("");

    const scrollWrap = document.getElementById("archives-scroll-wrap");
    const scrollHint = document.getElementById("archives-scroll-hint");
    const updateScrollCue = () => {
      const atBottom = scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 8;
      if (scrollWrap) scrollWrap.classList.toggle("is-at-bottom", atBottom);
      if (scrollHint) scrollHint.textContent = atBottom ? "end of archive" : "scroll for more ↓";
    };
    scroll.addEventListener("scroll", updateScrollCue, { passive: true });

    let decryptRaf = 0;
    let unsealTimer = 0;
    const stopUnsealFx = () => {
      if (decryptRaf) {
        window.cancelAnimationFrame(decryptRaf);
        decryptRaf = 0;
      }
      if (unsealTimer) {
        window.clearTimeout(unsealTimer);
        unsealTimer = 0;
      }
      if (heading) {
        heading.textContent = "Forbidden Archives";
        heading.classList.remove("is-decrypting");
      }
      if (count) {
        count.textContent = baseCountText;
        count.classList.remove("is-unsealing");
      }
    };

    const runDecrypt = (el, target) => {
      if (!el) return;
      const glyphs = "░▒▓/\\_-01#";
      const duration = 950;
      const scrambleInterval = 45;
      const start = window.performance && window.performance.now ? window.performance.now() : Date.now();
      let lastScramble = -scrambleInterval;
      let scrambled = target.split("").map((ch) => (ch === " " ? " " : glyphs[Math.floor(Math.random() * glyphs.length)]));
      el.classList.add("is-decrypting");
      const tick = (now) => {
        const t = Math.min(1, Math.max(0, (now - start) / duration));
        const revealed = Math.floor(t * target.length);
        if (now - lastScramble >= scrambleInterval) {
          lastScramble = now;
          for (let i = revealed; i < target.length; i++) {
            if (target[i] !== " ") {
              scrambled[i] = glyphs[Math.floor(Math.random() * glyphs.length)];
            }
          }
        }
        let out = "";
        for (let i = 0; i < target.length; i++) {
          out += i < revealed || target[i] === " " ? target[i] : scrambled[i];
        }
        el.textContent = out;
        if (t < 1) {
          decryptRaf = window.requestAnimationFrame(tick);
        } else {
          decryptRaf = 0;
          el.textContent = target;
          el.classList.remove("is-decrypting");
        }
      };
      decryptRaf = window.requestAnimationFrame(tick);
    };

    const icon = toggle.querySelector(".archives-toggle-icon");
    const label = toggle.querySelector(".archives-toggle-label");
    const setOpen = (open, animate) => {
      stopUnsealFx();
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
      if (icon) icon.textContent = open ? "▾" : "▸";
      if (label) {
        label.textContent = open ? "hide forbidden archives" : "forbidden archives (2012—2017)";
      }
      if (open) {
        const prefersReduced =
          window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (animate) {
          panel.classList.remove("is-opening");
          void panel.offsetWidth;
          panel.classList.add("is-opening");
          if (!prefersReduced) {
            runDecrypt(heading, "Forbidden Archives");
            if (count) {
              count.textContent = `unsealed · ${baseCountText}`;
              count.classList.add("is-unsealing");
              unsealTimer = window.setTimeout(() => {
                unsealTimer = 0;
                count.textContent = baseCountText;
                count.classList.remove("is-unsealing");
              }, 1450);
            }
          }
          scroll.querySelectorAll(".archive-row").forEach((row, idx) => {
            row.classList.remove("is-declassifying");
            if (idx < 8) {
              row.style.setProperty("--delay", `${140 + idx * 55}ms`);
              void row.offsetWidth;
              row.classList.add("is-declassifying");
            }
          });
        }
        window.requestAnimationFrame(() => {
          updateScrollCue();
          if (animate) {
            const section = document.getElementById("archives") || panel;
            const sectionRect = section.getBoundingClientRect();
            const panelRect = panel.getBoundingClientRect();
            const bottomGap = 32;
            const topGap = 24;
            if (panelRect.bottom > window.innerHeight - bottomGap) {
              const needed = panelRect.bottom - (window.innerHeight - bottomGap);
              const maxScroll = Math.max(0, sectionRect.top - topGap);
              const delta = Math.min(needed, maxScroll);
              if (delta > 0) {
                window.scrollBy({ top: delta, behavior: prefersReduced ? "auto" : "smooth" });
              }
            }
          }
        });
      }
    };

    toggle.addEventListener("click", () => {
      setOpen(panel.hidden, true);
    });

    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("archives") === "1") setOpen(true, false);
    } catch {
      // Ignore URL parsing issues
    }
  }

  function scrollToSectionTop(sectionId) {
    const section = document.getElementById(sectionId);
    if (!section) return;
    window.requestAnimationFrame(() => {
      const topGap = 24;
      const rect = section.getBoundingClientRect();
      const targetY = Math.max(0, window.scrollY + rect.top - topGap);
      const prefersReduced =
        window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: targetY, behavior: prefersReduced ? "auto" : "smooth" });
    });
  }

  /* Interactions & keyboard shortcuts */
  function bindEvents() {
    const themeBtn = document.getElementById("theme-toggle");
    if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

    const timelineToggle = document.getElementById("timeline-toggle");
    if (timelineToggle) {
      timelineToggle.addEventListener("click", () => {
        const willExpand = !state.timelineExpanded;
        state.timelineExpanded = willExpand;
        if (willExpand) {
          (data.timeline || []).forEach((i) => {
            if (i.details) state.openTimelineDetails.add(i.org);
          });
        } else {
          state.openTimelineDetails.clear();
        }
        renderTimeline(willExpand);
        scrollToSectionTop("timeline");
      });
    }

    const recognitionsToggle = document.getElementById("recognitions-toggle");
    if (recognitionsToggle) {
      recognitionsToggle.addEventListener("click", () => {
        const willExpand = !state.recognitionsExpanded;
        state.recognitionsExpanded = willExpand;
        renderRecognitions(willExpand);
        scrollToSectionTop("recognitions");
      });
    }

    const highlightsToggle = document.getElementById("highlights-toggle");
    if (highlightsToggle) {
      highlightsToggle.addEventListener("click", () => {
        const willExpand = !state.highlightsExpanded;
        state.highlightsExpanded = willExpand;
        renderHighlights(willExpand);
        scrollToSectionTop("projects");
      });
    }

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
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("timeline") === "all") {
        state.timelineExpanded = true;
        (data.timeline || []).forEach((i) => {
          if (i.details) state.openTimelineDetails.add(i.org);
        });
      }
      if (params.get("recognitions") === "all") state.recognitionsExpanded = true;
      if (params.get("projects") === "all") state.highlightsExpanded = true;
      if (params.get("details") === "1") state.openTimelineDetails.add("Tesla × xAI");
    } catch {
      // Ignore URL parsing issues
    }
    applyTheme(getTheme(), false);
    renderIntro();
    renderTimeline();
    renderPapers();
    renderTeaching();
    renderRecognitions();
    renderHighlights();
    renderForbiddenArchives();
    bindEvents();
    loadRepos();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
