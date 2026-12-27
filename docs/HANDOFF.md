# DTS Portfolio - HANDOFF

Last updated: 2026-12-27 (third /cinematic round = reel film deck, big display heading, mini theatre poster, no line across the film: committed locally, NOT pushed; waits for the founder's "push". Live = d24c2f5. e2e: start WebKit 25 s after Chromium, only two browsers at once)

## Goal
Client-facing portfolio + price site for Dream Team Services. Apple-grade, phone-first, English/Telugu, deep links +
"Share on WhatsApp" everywhere. Stack: Vite + React 18 + TS + Tailwind + motion, Firestore (pf_*), Cloudinary, Vercel.
Full round-by-round history (17-23 Dec): `docs/archive/HANDOFF-2026-12-17-to-23.md` (open only when a detail is needed).

## State
- **26-27 Dec: /cinematic = 3D theatre** (founder's reel DhEr2soh72O; plan + his later rules: `docs/superpowers/specs/2026-12-26-cinematic-theatre-design.md`). Code `src/components/theatre/`: `hall.ts` = the hall in three.js, `Theatre.tsx` = player, seat map, buttons, film list. Films = `src/data/cinematic.json` (YouTube id, title, client); add one = add a line, its WhatsApp button comes by itself. Chinni's Function stands last: black bars are inside that video file.
  - The YouTube iframe stands behind a see-through hole in the canvas (CSS matrix3d from `screenMatrix()`). `useFrameScale`: Chrome's F12 phone mode shrinks other sites' frames (75 %), so the player's box grows by the same; 1 on real phones. It asks again for 8 s: on a busy laptop Chrome shrinks late, without a resize event (`yt-probe.mjs <out> <base> 14` shows it second by second).
  - Every seat has ONE camera pose with one eye-like lens (`EYE_LENS`), the same before and while playing. Never zoom on Play or on sitting down (he rejected it 3 times).
  - **27 Dec, second round (live since d24c2f5): a long big hall.** Rows A-S (19) x 20 seats up to both side walls, gentle slope (RISE 0.75 per 3.1 m) and 33 m long: the founder wants length to the back, "not a mountain" and not a higher ceiling. Screen 31.5 units (1 = 0.47 m) fills the front wall, no curtains. Hall view: camera low over the heads, film 0.7 of the height (his "width is not growing"): the film is 16:9, so wider = also higher; never stretch or crop it. Turning goes the full 360 degrees (`around(yaw)`).
  - **27 Dec, third round (local):** under the hall = `FilmDeck.tsx` + `MiniTheatre.tsx` + `more.css`.
    - Deck = reel DZC-BeUxP8z (`Dts ads/references/cinematic_films_ref_DZC-BeUxP8z.mp4`), measured frame by frame: 5 square cards on a ring, one step per 1.5 s, numbers at the top of the file. It stops under the mouse, on keyboard focus, by its button and with reduced motion; swipe turns it; a tap plays the film. `at` / `zoom` in cinematic.json choose the square cut of a thumbnail.
    - Heading font "DTS Display" = our own drawing (`tools/make-display-font.py`, needs fonttools + brotli + shapely): capitals and . , ! ' - / : only. Telugu = Tiro Telugu. Small text = Instrument Sans.
    - Mini theatre: ChatGPT pictures `poster.webp` (shop owner; no cameras or crew, he does not use any) and `row.webp`; words are real HTML; the hands (`.ci-hand`) show what to tap.
    - Dark line across the film: YouTube shades its two halves separately; at odd scales both cover one pixel row. `fit()` in Theatre.tsx gives the player a round scale and an even height. Check: `theatre-line.mjs <out> <WxH> <seats>`, real Windows scaling: `theatre-line-real.mjs … WxH@1.25`.
  - Projector light = raymarched shader (`BEAM_FRAGMENT`, `BEAM_POWER`), only while the lights are out. Seats = `seat.ts` (photo atlas `seat*.webp`), two instanced meshes: light far seats + fine near seats (`placeSeats`); all fine ones froze every seat change for a second.
  - Audience = 8 people x 5 views (`public/cinematic/audience-*.webp`, ChatGPT pictures cut by `shots-review/people.py`; side/front34/front are whole sitting bodies); the view follows the camera so all face the screen. Nobody sits in or beside your seat or before the film.
  - Seat map: the heading stands beside the seats where it fits (`--gap`), else above; check with `theatre-map.mjs <out> en|te` (11 sizes, 0 seats covered or cut).
  - Play = hall lights out (`setHouse(0)`), back on at the end. No full screen button of ours.
  - Phones: a tap on the hall or the film puts buttons + top bar away, the next brings them back (`clean`); taps on the film are seen as focus going to the iframe. One-time hints `Tap screen for full experience` / `Tap again for buttons`. Seats there are chosen only on the seat map.
  - "I want this ad" on every film card and in the theatre = WhatsApp with title, client and youtu.be link (`wantText`).
  - Checks (dev server or preview): `theatre.mjs <out> <WxH> [engine]`, `theatre-look.mjs`, `theatre-tap.mjs <out> [base] chrome` (use REAL Chrome: it reports film taps differently), `theatre-want.mjs`, `theatre-deck.mjs [base] [engine] [WxH]`, `theatre-more.mjs <out> <WxH> en|te`, `yt-probe.mjs` (F12 mode), `theatre-extra.mjs`, `theatre-soak.mjs`, all in shots-review. NOT seen on a real iPhone: player alignment, first-tap sound, film taps.
- 23 Dec (night): **/software = the founder's reference reel** (Figma 'Fashion.' landing, `Dts ads/references/fashion_landing_ref_DD68KjVzghB.mp4`, "exactly ditto, same styling/animations/fonts, mainly mobile + smooth"). The first build went to a separate /demo/fashion by mistake; it is removed (page, route, /websites teaser, SEO entry). Code: `src/components/softstore/` (SoftStore.tsx, softstore.css, screens.ts); `src/pages/Software.tsx` just renders it (unknown slug = 404). App.tsx hides TopBar + FloatingActions on /software* (panel has its own nav: DTS logo, Home/Websites/Software/Contact, EN/Telugu pill, enquiry bag; phones = burger with the full NAV); Intro + Footer stay; deck pop waits until the DTS intro is gone. One pinned stage (175svh / 160svh phones), phases intro -> fan ('The Ultimate SOFTWARE', tags 'Free live demo' / 'WhatsApp built-in', soft.sub, Explore More) -> row ('Ready Software Built For Your BUSINESS', 6 cards = 3 school + 3 gym screens, Ask price on WhatsApp). Card = `/software/<slug>` (history state fromList; deep link opens it directly) product page portaled to <body>: 3:4 shared-element screen (same ratio as the card, no squash), feature chips (multi-pick), Phone/Laptop view (laptop mock with the desktop shot), Add to enquiry -> bag (sessionStorage `dts.sw.enquiry`) -> one WhatsApp message listing software + picked features. Strings EN/TE live in SoftStore.tsx (not strings.ts). Cards: `public/software/cards/<id>.webp` 780x1040 + `-400.webp`; NOW TEMPORARY crops of the landing shots, real app screens being captured from our demo apps. Checks: `node shots-review/software.mjs <out> [base] [engines] [WxH,...]` (local) + e2e step 11; Chromium e2e all PASS on the preview build, WebKit flow PASS via software.mjs (WebKit suite still stops at the old intro-timing flake). NOT pushed.
- Git: work against origin = dreamteamservicespvt/dts-portfolio, branch `main`, only. The copy repo (Satyanarayana2417/dts-portfolio) and https://dts-portfolio-5med.vercel.app are Siva's old test copy: not live, no push needed (see Deploy).
- Site is DARK for everyone (`LIGHT_THEME_ENABLED=false`, src/lib/theme.ts). /social sections sit on lavender paper (#eeebf6).
- Founder watches the Vite dev server on :5173 (HMR), so he sees CSS/TS edits live.
- 24 Dec (night): **/ads/videos hero = AD GALLERY** (`src/components/adgallery/`), the founder's 4th reel Df72hS5sxi0 (`Dts ads/references/videos_page_ref4_Df72hS5sxi0.mp4`, a curved 3D gallery wall) in dark mode. Rejected before it the same night: Banana Bliss switcher, AD WORLDS planets, a 3D card ring (reel DXo5ErYkloc). 23 frames = each business type's newest ad (`src/data/video-worlds.json` ids, pictures `public/worlds/<slug>-0.webp` on Cloudinary, Drive thumb fallback). Camera inside a CSS-3D cylinder: desktop wide lens (`edge` 76 deg) = small far frames in the middle, big ones at the sides; phones narrow lens (20 deg) = 2-3 big frames. Wall/floor = one static canvas. Auto-walk 130 s/lap, drag/swipe + fling, round prev/next, 'YOU ARE WALKING PAST:' + Oswald name. Tap a frame = it grows and the ad plays INSIDE it with sound (`src/data/video-gallery.json` = 23 light Cloudinary mp4s made by `scripts/build-gallery-clips.py`, Drive preview fallback) + 'Watch all <type> ads' + WhatsApp 'I want an ad like this'. Founder asked: no visible title/line/count/share above it (sr-only). The 2,096-video grid below is unchanged. Tests: `shots-review/gal.mjs` (Chromium+WebKit, tap at the stage centre: WebKit boundingBox of 3D frames is wrong), e2e 56 pass.
- 23 Dec: footer 360 = `public/footer/street360/` (60 frames l/ 1120x840 + p/ 600x800, frames.json, loop, frame 0 = office). Made from the founder's own screen recording of Google's 360 at our gate (Videos/Captures/...14-14-13.mp4), with the cursor, Google UI and road labels removed. The 3 DTS signboards from his photo sit on the real building (frames 0-7, 53-59). Rebuild: `scripts/street360/README.md` (sources in assets-raw/street360/). Keep the "Imagery © 2026 Google" credit visible. Wired into the footer by the other session ('Home phone loader animation'). UNCOMMITTED.
- /social rounds of 23 Dec and the solved deploy blocks of 25-26 Dec: moved to the archive file above, word for word.
- Shot scripts (preview or dev server): `node shots-review/heads.mjs <out> [base]` (both heads, Chromium+WebKit 1440/390/360), `shots-review/rdust.mjs <out> [base] [engines]` (review dust stage), deck.mjs, logos.mjs, sreviews.mjs.

## Next steps
- **/cinematic:** founder's check on a real iPhone (player exactly on the screen, sound on the first tap, tap on the film hides the buttons).
- **RESOLVED 26 Dec:** repo made public by the founder, 926d8e3 deployed, new video player confirmed in the live bundle. Repo is PUBLIC now: never commit secrets or private client data; making it private again may bring the block back. History scan 26 Dec: only the public Firebase web config. Older notes below are history.
0. /software (reel store): swap the temporary cards for the real app screens if not done; founder feedback on phone (fan spacing, speed, copy); then push with the rest.
1. Founder's next feedback on the 3 changes above (reviews head, varsity Accounts head, card-shaped dust).
2. Gayatri Associates: no Instagram link found (card says 'Social media' + 'View our work'): ask the founder for the link.
3. Founder "push" -> `git push`, then deploy (see Deploy), open live /, /social, /clients/jemini-tiffins on a real iPhone.
4. Video sharing: 13 private review/launch videos (`pendingShare` in src/data/client-videos.json) + ad category folders need 'Anyone with the link' (founder OK).
5. Live Firestore rules: add pf_clients (console), then Import starter data in /admin.

## Tests
- `npm run build`, then `npx vite preview --port 4175 --strictPort` (a NEW server after every build: a preview started before the build serves 404s for the new hashed files, so the intro test fails), then `BASE=http://localhost:4175 node tests/e2e.mjs`.
- 23 Dec: Chromium 28/28 PASS (incl. '/social picker, accounts, reviews'); the WebKit half stopped at the intro-skip timing step (CPU 100%: OneDrive sync of build files + the :5173 dev server). Known flakes: intro timing under load, WebKit /ads/videos chip click.
- The /social e2e step now scrolls to #reviews and waits for the testimonial (ReviewDeck lays the card only once it is in view).
- Also: `node tests/hero-fold.mjs [--shots]`, `node tests/admin-e2e.mjs` (emulators), `node scripts/screenshots.mjs`.

## Gotchas
- `npm run build` fails with 'No matching HTML proxy module' when the shell's folder starts with a small `c:`: cd to `C:/...` first.
- Deck fragment shaders need highp; deck destroy() must NOT call loseContext() (StrictMode remount reuses the canvas).
- Canvas card text uses STATIC @fontsource/outfit (WebKit draws variable fonts thin on canvas); same for Oswald in CSS heads.
- WebKit logs a 'Temporal.Duration' RangeError from its own video controls when a review plays: not our code.
- e2e needs a build with `VITE_SITE_URL` = the test address (share links), then REBUILD without it.
- Playwright WebKit on Windows has no CSS 3D perspective; check 3D on a real iPhone (`npx vite preview --port 4174 --host`).
- Short phones (<=760px tall) have overrides in index.css: always test 360x640 too.
- Never deploy repo firestore.rules (lacks Ad Factory rules in dts-review). vercel.json rewrite destination must be "/".
- Grids of cards need `grid-cols-[minmax(0,1fr)]` on phones. Logos still missing: anusha-europe, most social-only clients (monograms).
- Project lives in OneDrive: every build makes OneDrive + explorer busy for a minute; don't trust timing tests right after a build.

## Data + pipelines
- `src/data/data.json` `clients[]` (28 social clients); `bundle.js buildClients` adds website-only profiles (45 total). Jemini Tiffins review = Cloudinary video `x3v4a1bznucotbtmhksl`.
- Social screenshots: `assets-raw/social/` -> `npm run sync-assets` -> `npm run upload-cloudinary` -> build. `assets-raw/social/meta.json` = account order + `facebookVerified`.
- Ad videos: /ads/videos (`public/data/videos.json`, 2096) from `python scripts/build-videos.py` (needs local scripts/drive-raw.json + drive-folders.json, not committed).
- Cloudinary: account dvmrhs2ek, unsigned preset `dts_portfolio` (uploads -> dts-portfolio/uploads, videos -> dts-portfolio/reviews).
- Firestore: `pf_clients` replaces `pf_smmClients`; app falls back to bundled data if reads fail.

## Deploy
- **24 Dec: PRODUCTION = https://www.thedreamteamservices.com** = the owner's Vercel project `dts-portfolio` (team dream-team-services-projects), connected to dreamteamservicespvt/dts-portfolio, branch `main`. A push to `main` should deploy it. dts-portfolio-5med is only Siva's test copy.
- `VITE_SITE_URL` (`buildCommand` in `vercel.json` + `.env.production`; the Vercel env variable still holds the old address and is overridden) sets canonical, sitemap and share links. e2e compares share links with BASE, so build for tests with `VITE_SITE_URL=http://localhost:4173 npm run build`.
- Old site's pages (/about, /services, /contact, /investors, /portfolio, /ai-robotics) redirect in `vercel.json`. Old site = Vercel project `thedreamteamservices-com`, kept for rollback: move the domain back there.
- To ship: `git pull`, build + tests, then `git push origin main` (never force-push; every push can change the live site). Then check the Vercel status next to the commit on GitHub and open the live site. Test copy only, NOT live: https://dts-portfolio-5med.vercel.app (auto-deploys from the copy repo Satyanarayana2417/dts-portfolio); don't push there to ship, and don't delete either one (Siva decides).
- Old Vercel address: https://dreamteamportfolio.vercel.app (use the www address above). GitHub dreamteamservicespvt/dts-portfolio (main); Siva (Satyanarayana2417) has write access.
- The Vercel plan is Hobby and may block a commit whose author is not the owner. If a deploy is blocked or fails: stop and send the founder the exact message. Don't change the commit author and don't deploy another way.
- Brain lesson branch lesson/satyanarayana2417-20261221-in-card-video-playback-real-80s-type in ~/.claude/brain: push failed (no access); PR it when access is fixed.
