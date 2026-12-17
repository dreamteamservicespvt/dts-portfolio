# DTS Portfolio - HANDOFF

Last updated: 2026-12-17

## Goal
Client-facing portfolio + price site for Dream Team Services, built from scratch (founder rated earlier artifact drafts 0/10).
Apple-grade premium UI, extremely simple for non-literate clients, English/Telugu, every service/package/sector/project has its own
deep link + "Share on WhatsApp" for the sales team. Stack: React + Vite + TS + Tailwind, Firestore (later), Cloudinary, GitHub, Vercel.

## State
- Content source of truth: `brief/data.json` (28 websites, 2 software, ad/social/design/combo prices in INR, 29 SMM clients). Phone 99599 35203.
- Real assets: `assets-raw/` (DTS logo, client logos from their own sites, screenshots being captured by an agent -> `assets-raw/shots/`, `manifest.json`).
- App: being built in this folder by a build agent (local git commits only).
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
