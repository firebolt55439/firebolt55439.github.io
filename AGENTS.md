# AGENTS.md

Guidelines for agents and contributors working on `skohli.dev` (`firebolt55439.github.io`).

## Architecture

Zero-build static site hosted directly on GitHub Pages (`legacy` mode from `master` at `/`, with `.nojekyll` and `CNAME` → `skohli.dev`). No bundler, no Jekyll, no npm build step.

- `index.html` — Semantic shell, theme bootstrap (`?theme=light|dark` → `localStorage` → `dark`), Open Graph / Twitter Card tags (`assets/img/og-card.png`), `rel="me"` links, `schema.org` `@graph` JSON-LD (`WebSite` / `ProfilePage` / `Person`), and static HTML fallback copy (`#bio`, `#contact-row`, and compact lists) for first-wave crawlers.
- `assets/css/main.css` — Single-column (`max-width: 680px`) editorial stylesheet with dark and light CSS custom properties, hairline lists, inline tooltips (`.easter-tip`), and collapsible archives drawer.
- `assets/js/data.js` — Single source of truth (`window.SITE_DATA`) for profile, bio, `timeline`, `teachingAwards`, `teaching`, `recognitions`, `papers`, `highlights` (Selected Builds), `repoOverrides`, `fallbackRepos`, and `forbiddenArchives`.
- `assets/js/app.js` — Rendering, inline monochrome SVG icon maps (`TIMELINE_ICONS`, `BUILD_ICONS`, `REPO_ICONS`), live GitHub REST API sync (30-min `localStorage` cache + `fallbackRepos`), inline clipboard feedback, and keyboard shortcuts (`t` theme, `c` email, `/` filter).
- `robots.txt` / `sitemap.xml` — Search indexing config pointing crawlers to `https://skohli.dev/sitemap.xml`.
- `.nojekyll` / `CNAME` — Required for static GitHub Pages serving at `https://skohli.dev/`. Do not delete or modify `CNAME`.

## Design System

- **Layout:** Single centered column (`max-width: 680px`). Generous whitespace, `1px` hairline row dividers, subtle full-bleed row hover shading. No cards, no drop shadows (except tooltip), no background gradients/glows, no dot grids, no pill-tag badges, no floating toasts, no modal chrome.
- **Palette (warm-neutral monochrome + warm amber — NO blue anywhere):**
  - Dark default (`[data-theme="dark"]`): `--bg: #0e0e0e`, `--hover: #171717`, `--border: #232323`, `--text: #f0efec`, `--text-secondary: #9b9994`, `--text-muted: #65635e`, `--accent: #d99b52`.
  - Light (`[data-theme="light"]`): `--bg: #f9f8f6`, `--hover: #f1efe9`, `--border: #e4e1da`, `--text: #161614`, `--text-secondary: #5c5a55`, `--text-muted: #8b8880`, `--accent: #b4691e`.
- **Typography:** `Inter` body/headings paired with `IBM Plex Mono` metadata/dates/links (`font-variant-numeric: tabular-nums`).
- **Icons:** Bespoke `15×15` `currentColor` inline SVGs (`viewBox="0 0 24 24"`) brightening subtly from `--text-muted` to `--text` on row hover. Avoid external icon CDNs.
- **Tooltips:** Pure-CSS `.easter-tip` (`display: inline;`, dotted underline) for subtle notes (e.g., *Digital Optimus* easter egg, degree focus areas). Keep `display: inline` so long text never triggers horizontal overflow.
- **Tone:** Minimal, confident, tech-enthusiast—not a verbose resume dump.

## Content & Privacy Rules

- **Keep static HTML in sync:** When editing `profile.bio` or compact rows in `assets/js/data.js`, update the static fallback markup in `index.html` (`#bio`, `#contact-row`, `#timeline-list`, `#papers-list`, `#teaching-list`, `#recognitions-list`, `#highlights-list`) and meta/JSON-LD descriptions so crawlers and users see identical copy.
- **No CV/Resume/Transcript links:** Never add links to PDFs; keep `CV available on request` as a `mailto:` request link (never link to PDFs). Do not copy newer resumes into the repo, and never publish phone numbers or street addresses. (Legacy PDFs remain unlinked in `assets/`.)
- **Repo exclusions:** `normalizeRepos()` in `assets/js/app.js` and `repoOverrides` in `assets/js/data.js` match case-insensitively and exclude forks, `cors-proxy-heroku`, `hackmit2021`, `audiocatcher`, and anything matching `fanfic`. Keep these excluded.
- **Forbidden Archives curation:** Only include wholesome/funny childhood side projects in `forbiddenArchives.items` (`2012—2017`). Exclude fanfic, security-exploit scripts, and folders containing third-party/school names. Keep collapsed by default (`hidden`).

## Local Preview & Verification

```bash
python3 -m http.server 8000
```

- Query params: `?theme=light` / `?theme=dark` (theme override), `?timeline=all` / `?recognitions=all` / `?projects=all` (expand optional rows), `?archives=1` (opens Forbidden Archives drawer for inspection).
- Validate JSON-LD in `index.html` (`json.loads`) and `sitemap.xml` (`ElementTree`) after SEO edits.
- Visually check changes across desktop (`1440px`), tablet (`720px`), and mobile (`520px`) in headless Chrome (`file://.../index.html` works offline using `fallbackRepos`), verifying zero horizontal overflow and no unintended blue hex values.

## Deployment

Pushing to `master` triggers GitHub Pages (`build_type: legacy`, `cname: skohli.dev`, `https_enforced: true`). Bump the `?v=` query parameter on `main.css`, `data.js`, and `app.js` in `index.html` whenever changing CSS/JS so GitHub Pages' 10-minute `Cache-Control: max-age=600` never serves mismatched assets. Check status with:

```bash
gh api repos/firebolt55439/firebolt55439.github.io/pages
gh api repos/firebolt55439/firebolt55439.github.io/pages/builds/latest
```
