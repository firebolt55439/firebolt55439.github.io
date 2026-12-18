# skohli.dev

Personal website for Sumer Kohli (`firebolt55439.github.io`), served as a zero-build static site on GitHub Pages at [https://skohli.dev](https://skohli.dev).

## Sections

- **Intro** — Concise ML/systems bio with inline `alphaXiv` link, *Digital Optimus* easter-egg tooltip, contact links (`email`, `GitHub`, `LinkedIn`, `Google Scholar`), and `CV available by request`.
- **Timeline** — Minimal reverse-chronological career and education ledger with monochrome inline SVG icons, separated Tesla full-time/internship entries, *summa cum laude* sub-line, and hover/focus tooltips for degree focus areas.
- **Papers** — Peer-reviewed publications with `co-first` tags, verified DOI links, inline `bibtex` copy, and Google Scholar link.
- **Teaching** — Stanford CS111 (`2023—2024`) and UC Berkeley CS61B / EECS16A/B (`2019—2022`) with links to the *Outstanding GSI ’21* and *Extraordinary Teaching ’20* awards.
- **Selected Builds** — Curated ML, systems, and side projects with bespoke monochrome SVG icons.
- **Open Source** — Live-synced GitHub repository index (30-min `localStorage` cache + offline snapshot fallback) with `/ filter` search, plain-text language tabs, and distinct inline SVG icons.
- **Forbidden Archives** — Collapsible, scrollable easter-egg drawer of 38 childhood side projects (`2012—2017`).

## Keyboard Shortcuts

- `t` — Toggle dark / light theme
- `c` — Copy email address
- `/` — Focus open-source filter input (`Esc` clears & blurs)

## Files

- `index.html` — Layout shell, SEO metadata, Open Graph / Twitter tags, `schema.org/Person` JSON-LD, and static bio fallback.
- `assets/css/main.css` — Single-column (`680px`) warm-neutral monochrome stylesheet with restrained amber accent (dark default, light toggle).
- `assets/js/data.js` — Single source of truth for content, repo overrides, fallback snapshot, and Forbidden Archives.
- `assets/js/app.js` — Rendering, SVG icon maps, live GitHub sync, clipboard actions, and shortcuts.
- `robots.txt` / `sitemap.xml` — Search indexing rules (`robots.txt` disallows PDFs).
- `AGENTS.md` — Conventions, design system rules, privacy constraints, and deploy checks for contributors/agents.
- `.nojekyll` / `CNAME` — Static GitHub Pages configuration for `skohli.dev`.

## Local Preview

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000` (optional flags: `?theme=light`, `?archives=1`).
