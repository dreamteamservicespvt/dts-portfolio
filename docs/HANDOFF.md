# DTS Portfolio - HANDOFF

Last updated: 2026-12-17 (afternoon)

## Goal
Client-facing portfolio + price site for Dream Team Services. Apple-grade, phone-first, English/Telugu, deep links +
"Share on WhatsApp" everywhere. Stack: Vite + React 18 + TS + Tailwind + motion, Firestore (pf_*), Cloudinary, Vercel.

## State
- LIVE: https://dreamteamportfolio.vercel.app (Vercel project dts-portfolio; `vercel deploy --prod --yes`). GitHub dreamteamservicespvt/dts-portfolio (main). Siva (Satyanarayana2417) has write access.
- 17 Dec afternoon (LOCAL commits, not pushed/deployed): light theme default + toggle (`dts.theme`, class `dark` on <html>, inline no-flash script); one-screen home hero (6 picture tiles + WhatsApp button, checked 360x640..1920x1080); Clients model + /clients, /clients/:slug; Social redesign; video testimonials; admin Clients editor.
- Data: `src/data/data.json` `clients[]` (28 social clients; Car Cart/Cartz merged; website+social merged). `bundle.js buildClients` adds one profile per website not linked to a client (45 total). Testimonials per client; Jemini Tiffins = Cloudinary video `x3v4a1bznucotbtmhksl`.
- Social: 17 Instagram + 5 YouTube desktop screenshots synced + on Cloudinary (22). `assets-raw/social/meta.json` = account order (strongest first) + `facebookVerified` (only brightix, rebuild-womens show Facebook).
- Ad video portfolio: /ads/videos, /ads/videos/:cat, `?v=<id>` lightbox (Drive preview iframe, no copies). Data `public/data/videos.json` (2096, lazy fetch) + `src/data/video-cats.json` from `python scripts/build-videos.py` (needs uncommitted scripts/drive-raw.json + drive-folders.json). Drive thumbnails/embeds need the folders shared 'anyone with link' (pending); until then category art shows.
- Social pipeline: coordinator writes `assets-raw/social/social.json` + `<slug>-<ig|fb|yt>-<desktop|mobile>.webp`; `npm run sync-assets` -> `public/social/<clientSlug>-...` + `src/data/social-links.json` (matches slug / alias / website slug / name; prints unmatched). Then `npm run upload-cloudinary` (now includes /social) and build. UI shows a screenshot when present, else a link card (icon + handle + Open profile), else a name/logo tile.
- Firestore: `pf_clients` replaces `pf_smmClients` in the app. Repo `firestore.rules` lists pf_clients but was NOT deployed. If the live rules (published via console) list collections by name, add `pf_clients` there by hand, else public reads of pf_clients fail (app falls back to bundled clients per collection, so the site never breaks). After that: /admin > "Import starter data" to seed pf_clients.
- Tests (needs `npx vite preview --port 4173` after `npm run build`): `node tests/e2e.mjs` (50/50 Chromium+WebKit incl. theme, clients, testimonial plays with sound, social picker, ad videos), `node tests/hero-fold.mjs [--shots]` (54/54), `node scripts/screenshots.mjs` (shots-review/, git-ignored), `node tests/admin-e2e.mjs` (emulators, 9/9; run once to warm Vite deps, first cold run can time out), `npm run test:rules` (Java at D:/tools/jre21).
- Cloudinary: account dvmrhs2ek, unsigned preset `dts_portfolio`; admin uploads images to dts-portfolio/uploads, videos to dts-portfolio/reviews.

## Next steps
1. New social screenshots: drop into assets-raw/social, `npm run sync-assets && npm run upload-cloudinary && npm run build`, re-run e2e, commit.
2. Founder OK -> push + `vercel deploy --prod --yes`; open live /, /social, /clients/jemini-tiffins on a real iPhone.
3. Live Firestore rules: add pf_clients (console), then Import starter data in /admin.

## Gotchas
- Never deploy repo firestore.rules (lacks Ad Factory rules in dts-review).
- vercel.json rewrite destination must be "/" (cleanUrls).
- Grids of cards need `grid-cols-[minmax(0,1fr)]` on phones, else long names overflow.
- Home floating WhatsApp is hidden until the hero is scrolled away (hero has the big button).
- Logos still missing: anusha-europe, most social-only clients (monograms shown). Jemini logo was cropped from the testimonial video ("Logo by Dream Team").

## Deploy note (17 Dec 2026)
- Live: https://dreamteamportfolio.vercel.app (Vercel project dts-portfolio, Hobby plan, owner dreamteamservicespvt).
- Hobby plan BLOCKS deploys whose git commit author is not the owner. Deploy from a copy without .git (see .vercelignore), or ask the owner to deploy.
- Ad videos play from Google Drive preview links; they need "Anyone with the link" sharing on the business category folders (pending founder OK).
- scripts/drive-raw.json, drive-folders.json, harvest-drive.py stay local (Drive metadata, not committed).
