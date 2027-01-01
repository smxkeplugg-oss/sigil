# SHARED_STATE

## What is live

- URL: https://sigil.smokemixlab.workers.dev
- Host: Cloudflare Worker `sigil` (version 2, deployment `ed8f41ee-d432-4b22-836c-5e32a5ca7847`), account `0ffd02ee02c783d91df54ea6b703b74c`, workers.dev subdomain `smokemixlab`.
- Static assets: gzip+base64 in KV `ASSETS_KV` (`97359d5b1eef47feb6171981ab147ae5`), keys `index.html`, `styles.css`, `app.js`, `generator.js`, `favicon.svg`. The Worker reads KV on each request, so an asset update shows without a redeploy.
- Registry: D1 `DB` (`3a496903-976c-4020-9601-5288df0a7d47`), tables `marks` (unique `seed`, unique `base`+`variation`) and `counters`.
- No Cloudflare Pages project is used. `sigil.pages.dev` is taken by someone else (HTTP 200, not ours), and Pages Functions could not be deployed with the tools available. The Worker serves the same site and API.
- Repo: https://github.com/smxkeplugg-oss/sigil (branch `main`).

## Last verified

- Code commit verified live: `79232e14a788b3923f657a65bb725a5a935d6603` (source tree; docs and SHARED_STATE commits follow it).
- Generator KV key updated after that commit with a one-digit layout change (`stacked` second tile height 204 -> 224) so the repo, local build and live build match.
- Checked live (Jan 1, 2027, Cloudflare Worker version 2):
  - HTTP 200: `/`, `/styles.css`, `/app.js`, `/generator.js`, `/favicon.svg`, `/api/health`, `/api/stats`, `/api/gallery`, `/m/<id>` (shared view).
  - 390px wide: no sideways scroll (scrollWidth 375 at innerWidth 390), no text under 17px, preview tabs 48px tall.
  - All 6 styles render and are visible on light and dark previews (screenshots for badge, stacked, emblem, crest, hex, wordmark).
  - Palette spot checks on light: forest+hex, sand+hex (now has an ink outline when the hex uses the background fill), mono+emblem, berry+badge, cobalt+emblem, plum+stacked.
  - Fresh registration: new name registers, "New variation" gives a different SVG and registers the next free variation, share link copies and shows `/m/<id>`, opening `/m/<id>` shows the saved mark with 3 download buttons.
  - Downloads in a real browser: SVG 977 bytes valid, PNG 1024x1024 with transparent corner and opaque centre, favicon 64x64 with transparent corner.
  - Gallery refreshes after registration and on demand; counters move (`marks:15, downloads:12, shares:1, views:28` at last check).
  - Offer line and link on the live page match the exact wording; no personal names and no "AI" wording.

## Open bugs

- None known.
- Notes: a browser may keep old CSS/HTML for up to 5 minutes because static files are served with `max-age=300`. Hard reload fixes it.
- Marks made while offline are not registered until the connection returns; the UI shows "Saved on this device only".

## NEXT UP

- Optional: add `package-lock.json` to the repo.
- Optional: lower the static `cache-control` max-age or add a version query so updates show sooner.
- Optional: deploy via Cloudflare Pages if a free project name is available later.
