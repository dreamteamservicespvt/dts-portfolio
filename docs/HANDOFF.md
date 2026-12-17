# DTS Portfolio - HANDOFF

Last updated: 2026-12-17

## Goal
Client-facing portfolio + price site for Dream Team Services, built from scratch (founder rated earlier artifact drafts 0/10).
Apple-grade premium UI, extremely simple for non-literate clients, English/Telugu, every service/package/sector/project has its own
deep link + "Share on WhatsApp" for the sales team. Stack: React + Vite + TS + Tailwind, Firestore (later), Cloudinary, GitHub, Vercel.

## State
- Content source of truth: `brief/data.json` (28 websites, 2 software, ad/social/design/combo prices in INR, 29 SMM clients). Phone 99599 35203.
- Real assets: `assets-raw/` (DTS logo, client logos from their own sites, screenshots being captured by an agent -> `assets-raw/shots/`, `manifest.json`).
- App BUILT (2026-12-17, local commits only): Vite+React18+TS+Tailwind+motion. Routes /, /ads(/:pkg), /websites(/:sector, /p/:slug), /software(/:slug), /social(/:pkg), /design, /offers(/:combo), /admin. EN/Telugu toggle, share sheet (wa.me + copy + QR, Web Share on phones), deep-link spotlight, intro, tab bar, back-to-top. App data = `src/data/data.json` (copy of brief minus anand-travels, logos from manifest) + `src/data/te.json` (Telugu).
- Firebase project `dts-review` ("DTS Portfolio"): portfolio uses ONLY `pf_*` collections; `firestore.rules` has the pf_ block + placeholder for the old rules. Public reads use Firestore Lite; falls back to bundled data when empty/unreachable. Admin needs doc `pf_settings/admins {emails:[...]}`; seed via /admin "Import starter data" or `npm run seed`.
- Cloudinary: 89 images uploaded, map in `src/data/cloudinary-map.json` (img() adds f_auto,q_auto,w_).
- Tests: `npm run test:rules` (9/9, needs Java: portable JRE at D:/tools/jre21), `node tests/e2e.mjs` (30/30 Chromium+WebKit, needs `npx vite preview --port 4173`), `node tests/admin-e2e.mjs` (9/9 on emulators). Screenshots: `node scripts/screenshots.mjs [--engine=chromium|webkit]` -> `shots-review/` (git-ignored).
- Set `VITE_SITE_URL` in Vercel to the final domain (canonical/sitemap/og default to https://dts-portfolio.vercel.app).
- Cloudinary: account dvmrhs2ek (Dream Team Services Chrome, thedreamteamservicespvt@gmail.com). New unsigned preset `dts_portfolio` -> folder dts-portfolio. Test upload OK.
- Firebase: DTS account (thedreamteamservicespvt) is at the project limit. Only DTS project = `dts-com` = LIVE company website backend (inquiries, projects, reviews, team-members, users). NOT touched. Site uses bundled data until founder approves either (a) adding portfolio collections + a merged rules block to dts-com, or (b) deleting an unused project to free a slot.
- GitHub (gh login dreamteamservicespvt) and Vercel CLI (dreamteamservicespvt): to be used for repo `dreamteamservicespvt/dts-portfolio` (private) + Vercel project.

## Next steps
1. When build + assets agents finish: review screenshots (360/390/430/768/1440, light/dark, WebKit+Chromium), fix gaps.
2. Upload assets to Cloudinary (`scripts/upload-cloudinary.mjs`), build.
3. Create private GitHub repo, push, deploy to Vercel, open the live link on phone sizes, confirm content shows.
4. Firebase decision (above), then seed Firestore + deploy rules + enable admin.

## Gotchas
- Old drafts (claude.ai artifact RrPAtTG79sjL15SymVnk2C and `d:/dts ads/portfolio-draft`) are superseded; do not reuse their design.
- Ad sample videos: none exist on any website; empty state until the team adds links.
- Logos missing/weak: jemini-foods, anusha-europe, airavath, rebuild-fitness, anand-travels (anandtravels.agency returns 403 / may redirect).

## Live (17 Dec 2026)
- LIVE: https://dreamteamportfolio.vercel.app (Vercel project dts-portfolio, team dream-team-services-projects; deploy with `vercel deploy --prod --yes` from D:/dts-portfolio). VITE_SITE_URL set in Vercel.
- vercel.json rewrite destination must be "/" (not "/index.html") because cleanUrls is on, else /admin 404s.
- Firebase dts-review: Google sign-in on, domain authorized, pf_settings/admins doc created, pf_ rules published via console (NEVER deploy repo firestore.rules: it lacks Ad Factory rules).
- NOT done: GitHub push (auto-mode blocked using owner gh token; needs user OK or GCM login for dreamteamservicespvt); /admin "Import starter data" (site runs fine on bundled data).
