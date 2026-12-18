# skohli.dev

Personal website for Sumer Kohli (`firebolt55439.github.io`), served as a zero-build static site on GitHub Pages.

## Files

- `index.html` — Minimal single-column layout.
- `assets/css/main.css` — Warm-neutral monochrome styles (dark default, light toggle) with restrained amber accent.
- `assets/js/data.js` — Bio, papers, selected builds, and GitHub repo overrides.
- `assets/js/app.js` — Rendering, live GitHub repo sync (with cache and offline fallback), inline copy actions, and keyboard shortcuts (`t` theme, `c` email, `/` filter).
- `.nojekyll` / `CNAME` — Static GitHub Pages hosting at `skohli.dev`.

## Local Preview

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000` (or `http://localhost:8000/?theme=light`).
