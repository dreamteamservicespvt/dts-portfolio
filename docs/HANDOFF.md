# DTS Portfolio - HANDOFF

Last updated: 2026-12-23 (latest)

## Goal
Client-facing portfolio + price site for Dream Team Services. Apple-grade, phone-first, English/Telugu, deep links +
"Share on WhatsApp" everywhere. Stack: Vite + React 18 + TS + Tailwind + motion, Firestore (pf_*), Cloudinary, Vercel.
Full round-by-round history (17-23 Dec): `docs/archive/HANDOFF-2026-12-17-to-23.md` (open only when a detail is needed).

## State
- Git: main is 13 commits AHEAD of origin (last push 21 Dec, c7861f6) + the 23 Dec work committed locally on 23 Dec. NOT deployed: deploy only when the founder says "push" (see Deploy).
- Site is DARK for everyone (`LIGHT_THEME_ENABLED=false`, src/lib/theme.ts). /social sections sit on lavender paper (#eeebf6).
- Founder watches the Vite dev server on :5173 (HMR), so he sees CSS/TS edits live.
- 23 Dec: footer 360 = `public/footer/street360/` (60 frames l/ 1120x840 + p/ 600x800, frames.json, loop, frame 0 = office). Made from the founder's own screen recording of Google's 360 at our gate (Videos/Captures/...14-14-13.mp4), with the cursor, Google UI and road labels removed. The 3 DTS signboards from his photo sit on the real building (frames 0-7, 53-59). Rebuild: `scripts/street360/README.md` (sources in assets-raw/street360/). Keep the "Imagery © 2026 Google" credit visible. Wired into the footer by the other session ('Home phone loader animation'). UNCOMMITTED.
- 23 Dec: /social phones: the package picker walks every 2 s (was 3) and the first touch/tap stops it (onPointerDown + onClick on pickBox). /social page -> footer seam: no 6rem gap, a taller violet-to-black fade on the lavender (end of socialstory.css). Checked Chrome + WebKit at 390 / 1440. UNCOMMITTED.
- 23 Dec (latest), /social, founder round:
  - 'Client reviews' head: title BIG + centred on desktop AND phones (Lobster script, white + black outline + 3D, `.rd-script`, desktop clamp(84px, 9.4vw, 152px)); tagline = Oswald 500 caps, tracked 0.2em, between two short rules on desktop; phones no rules (one line). Classes `.rd-head` / `.rd-head--en` in reviewdeck.css.
  - 'Accounts we manage' head = VARSITY lockup (founder's 'VARSITY Athletic Club' image) in our colours: `src/components/accountdeck/AccountsTitle.tsx` + `.vs-*` in accountdeck.css. First word = Graduate (@fontsource/graduate) thickened by a white stroke, ink #141024 outline via 4 drop-shadows + 3D drop; rest = Yellowtail script (violet #4a36c3, white + ink outline, -7deg, over the block word); violet stars; tagline split on '. ' into black ROUNDED label chips (Oswald 600 caps; brain rule: no square chips). Telugu keeps SectionHead (centred). Tried + rejected: plain Graduate (too thin), Alfa Slab / Ultra / Holtwood (not collegiate), Mr Dafoe (messy), big 'A' monogram (clutter).
  - Review dust = the ref reel's 'Dust' (founder: "shape ante shape pettamani kaadhu, video choosi ala cheyi"; frames: Dts ads/references/social_accounts_ref_EM6CWlqPt.mp4 at 0.4-3.0 s): DeckGL `keep: 1` = each side card breaks into a DEEP BOX of its own grains, spread mostly toward the camera (z 0..1.05 card widths, pow 1.3), tiny x/y fuzz, so perspective opens the cloud outwards (straight inner edge, wider/taller outer side); pastel (mixed with the stage colour), calm shimmer, no rise; the break-up sweeps from the card's inner edge outwards while moving. A flat card-sized cloud was tried + rejected.
  - Static `@fontsource/oswald` 500/600 used (WebKit draws the variable Oswald too thin).
- 23 Dec (night, founder's phone video): phones: ring cards 0.27 x ring (was 0.31) + ring/centre at 52% so 'DTS 2,096+' stays clear; story pin 285svh (was 330, ring dwelt ~13 s); review stage clamp(620px, 86svh, 720px) + overflow-y visible (caption 'see what we did' was cut); picker stops only on a TAP (onPointerDown removed: a scroll touch froze it on Plus). Check: `node shots-review/phonefix.mjs <out> [base]`. LIVE on dts-portfolio-5med 19:26 (1d2c70c), checked on live: ring over DTS 0, caption inside stage, picker Starter>Plus>Pro>Ultra Pro, Chromium+WebKit 390/360.
- 23 Dec (late night, founder screenshots): review card + caption now centred together (DeckGL.setLift(px) moves cards+dust up by half the measured caption height; ReviewDeck re-measures .rd-live with a ResizeObserver), so big Android system text never pushes "see what we did" under the next section (checked 1.4x text, 360-1440). Footer .fs-stage height 100dvh (svh fallback): svh left a dark strip under the footer when the Android URL bar hid. Check: `shots-review/capfit.mjs`, `footgap.mjs`.
- 23 Dec (night, founder phone videos 8.23/8.27 pm): ROOT CAUSES on real Android: (1) URL bar hide = resize -> new geo -> SocialStory loop restarted the deal-in intro (cards blinked out and flew in) -> intro start + ring spin now refs, never restart; (2) .sx-stage 100svh < screen when the bar hides -> white strip under the hero AND the "DTS 2,096+" text 29 px above the ring centre. dvh was NOT enough (8.40 pm video: strip flashed while the bar slid, dvh updates only after) -> PERMANENT: stage 100lvh, everything inside laid out from 100svh (probe px, never changes when the bar moves; geo kept when the numbers match), panel travels SH, centre text top = ring centre px. Test: shots-review/urlbar.mjs (fakes svh 700 / lvh 756). Footer keeps dvh (its copyright is bottom-anchored) + .fs-run painted the stage-bottom dark; (3) picker froze after a step: the onClick hold on the whole box caught any tap on the big card (a mouse wheel never taps, so localhost looked fine) -> only a TAB tap stops it, walk gated on the tabs row (IO 0.6). Same svh-sticky pattern still in .wi-stage, .sl-stage, .ws-stage, .space-services-pin (other pages): check on a real phone before changing. Checks: shots-review/barhide.mjs, ringctr.mjs, picktouch.mjs.
- 23 Dec (night): /social PHONES (<900): page -> footer seam = band above the footer (`html.sx-on .ft.fs::before`, spacefooter.css end): lavender -> violet haze -> space black + 34 CSS dust dots; desktop unchanged.
- 23 Dec (evening): 'Our CLIENTS' logos: 2 local-only logos (Tata, Dhana Lakshmi) showed broken boxes on the busy :5173 dev server -> all local logos uploaded to Cloudinary (`npm run upload-cloudinary`, map 122) + SocialLogos onError = retry once, then drop that tile (never a broken box). Footer phones: 'Scroll to zoom in' cue sits above 'Get in touch' (--fs-s2h set in SpaceFooter measure()). Phone package picker auto-walk (Social.tsx) is now owned by ANOTHER chat (2 s steps, first touch stops it): don't edit it from two chats at once.
- 23 Dec (latest): PHONES only, Accounts Fold deck cards closer: space = w * 0.92 (was 1.08) in deckGL.ts layout(); desktop 1.12 unchanged. Shots: `node shots-review/deckphone.mjs <out> [base]` (Chromium+WebKit 390/360/430).
- 23 Dec earlier: Accounts deck = FOLD only (WebGL `src/components/accountdeck/`, logos + business name + 'Open Instagram' pill, IG_LOGO cut-outs in public/social/<slug>-logo.webp, DECK_SWAP Dr Ramesh Babu -> Gayatri Associates). Desktop + phone reviews = ReviewDeck (Dust frame, the real TestimonialCard over the middle; 1 real review = locked). Only 1 real review exists (Kiran Kumar).
- Shot scripts (preview or dev server): `node shots-review/heads.mjs <out> [base]` (both heads, Chromium+WebKit 1440/390/360), `shots-review/rdust.mjs <out> [base] [engines]` (review dust stage), deck.mjs, logos.mjs, sreviews.mjs.

## Next steps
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
- Deck fragment shaders need highp; deck destroy() must NOT call loseContext() (StrictMode remount reuses the canvas).
- Canvas card text uses STATIC @fontsource/outfit (WebKit draws variable fonts thin on canvas); same for Oswald in CSS heads.
- WebKit logs a 'Temporal.Duration' RangeError from its own video controls when a review plays: not our code.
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
- LIVE (founder 23 Dec: "dts-portfolio-5med.vercel.app idhey"): https://dts-portfolio-5med.vercel.app = Vercel on Satyanarayana2417, AUTO-deploys from the copy repo https://github.com/Satyanarayana2417/dts-portfolio (main). To ship: commit the LAST commit with `git -c user.name=Satyanarayana2417 -c user.email=168924054+Satyanarayana2417@users.noreply.github.com commit ...` (Hobby blocks other author emails), then `git push origin main` AND `git push https://Satyanarayana2417@github.com/Satyanarayana2417/dts-portfolio.git main`. dreamteamportfolio.vercel.app below is the OLD owner project (not updated).
- Live: https://dreamteamportfolio.vercel.app (Vercel project dts-portfolio, Hobby, owner dreamteamservicespvt). GitHub dreamteamservicespvt/dts-portfolio (main); Siva (Satyanarayana2417) has write access.
- Hobby plan BLOCKS deploys whose git commit author is not the owner: deploy from a copy without .git (see .vercelignore) with `vercel deploy --prod --yes`, or ask the owner.
- Brain lesson branch lesson/satyanarayana2417-20261221-in-card-video-playback-real-80s-type in ~/.claude/brain: push failed (no access); PR it when access is fixed.
