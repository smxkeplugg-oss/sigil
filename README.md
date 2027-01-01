# Sigil

Sigil is a free logo mark generator for small businesses. Type a business name, pick a trade, and get a geometric mark: an SVG, a 1024px transparent PNG, and a 64px favicon PNG. No sign-up.

Live: https://sigil.smokemixlab.workers.dev

## What it does

- 6 styles: badge monogram, stacked letters, abstract emblem, circle crest, hex mark, wordmark + symbol.
- 23 trades and 13 curated palettes.
- "New variation" always produces a different mark for the same name and trade.
- Previews on light, dark, and shopfront backgrounds.
- Downloads: SVG, 1024px PNG with transparent background, 64px favicon PNG.
- The generator runs entirely in the browser and works offline. Only registration, share links, the gallery, and counters need the network.

## Backend

The app runs as a Cloudflare Worker (`sigil`) that serves the static files and a small JSON API.

- D1 (`DB`): `marks` table (one row per generated mark, unique on seed) and `counters`.
- KV (`ASSETS_KV`): the static files, stored gzip+base64, decoded by the Worker.
- API:
  - `GET /api/health`
  - `GET /api/stats`
  - `GET /api/gallery`
  - `POST /api/marks` (register a mark; server picks the next free variation)
  - `GET /api/marks/:id`
  - `POST /api/marks/:id/download`
  - `POST /api/marks/:id/share`
- Share links: `/m/<id>` opens the saved mark.

## Local development

```bash
npm install
npm run build      # esbuild -> dist/worker.js, dist/mini, dist/kv, dist/site
npm run preview    # local static preview from dist/site
```

`node build.mjs` produces the minified Worker, the per-file minified assets, and the gzip+base64 payloads used for KV uploads.

## Structure

- `src/generator.js`: deterministic mark generator (`window.Sigil`, also CommonJS). Trades, styles, palettes, string hash, seed, symbol set, SVG renderers.
- `src/worker.js`: Worker fetch handler, API routes, KV asset server, CSP headers.
- `src/app.js`: UI state, pickers, registration, share, downloads, gallery, shared view.
- `src/index.html`, `src/styles.css`, `src/favicon.svg`: markup, styles, favicon.
- `build.mjs`, `upload-assets.mjs`: build and optional bulk KV upload scripts.
- `SHARED_STATE.md`: current live status, verified commit, open bugs, next steps.

## Website

The app is built by SMX. One-page sites: [$199 one-page site. $99.50 to start, $99.50 before go-live.](https://smokemixlab.org)
