# 39 Laetitia

Minimal monospace, Italian-language asteroid position page. GitHub Pages only:
no backend, API, Cloudflare, Actions, build tools, or external libraries.

## Publish

1. Create a GitHub repository named `39-laetitia`.
2. Upload `index.html`, `style.css`, and `script.js` to the repository root.
3. Open **Settings → Pages**.
4. Choose **Deploy from a branch**, select `main` and `/(root)`, then save.

The page calculates an approximate geocentric position locally when opened
and every 10 seconds. It uses a simplified Keplerian model, not a live
NASA/JPL ephemeris; do not use it for precision telescope pointing.
