# /cinematic: 3D theatre page (APPROVED 26 Dec 2026: "nvu cheyi")

Founder, 26 Dec 2026: new page "Cinematic"; he will give YouTube links later; wants the reel's 3D theatre, 3D screen
and rotation, the view of someone sitting in a seat, and mobile responsive. "First plan it."
Then, same day: "seat map view kaavali" and "youtube video play avvali screen pai", tools are Claude's choice.
Reference: `Dts ads/references/cinematic_theatre_ref_DhEr2soh72O.mp4` (12.9 s, 720x1280; the site is the laptop screen
in the middle, crop 720x450 at y=388; the video is dark, brighten with eq=gamma=1.5).

## What the reel does (measured)
| Time | Shot |
|---|---|
| 0.0-1.5 s | Camera near the screen looks BACK at the seats, pans round past the side wall. "Skip intro" top right |
| 1.5-4.5 s | Screen enters from the right, camera settles centred on it, seats in the foreground |
| 5.5 s | UI fades in: bottom left "Drag to look around / Scroll to zoom"; bottom right hall + film name + blue pill "Choose seats" |
| 6.0-8.5 s | User drags: looks left (wall letters), centre, right (wall letters + red EXIT door) |
| 9.0-9.5 s | Camera lifts and tilts to straight top-down over the rows |
| 10-12 s | Cross-fade to a flat seat map: rows A-H, 6 + aisle + 6 (96 seats), picked seats blue, Preview + Reserve |
| 12.5 s | Confirm card "A great view. A better night." |

Look: black hall, royal-blue carpet with lit step edges, padded seats with headrest logo (steel blue when lit from the
screen, near black from behind), thin white light lines running up the walls and across the ceiling, small ceiling
spots, big outlined wall letters with a blue glow, blue strips above and below a slightly curved screen.

## Approaches
1. **Real 3D with three.js + the YouTube player on the screen (PICKED).** Free look, sit in
   any seat, sharp on every size. Cost: a new library, loaded only on this page.
2. Pre-rendered camera video or frames. Light, but no free look and no seat choice.
3. CSS 3D like AdGallery. No new library, but seats would be flat cards, not this reel.

## Design
- Route `/cinematic`, nav item "Cinematic" (Chrome.tsx NAV + MobileMenu ITEMS), strings EN/TE, meta.js entry, e2e step.
- Hall built in code (no downloaded model): 96 instanced seats, no real-time shadows, no bloom pass; glows are textures.
- Flow: intro pan (skippable, once per session) -> centre seat -> drag to look -> "Choose your seat" (camera lifts, seat
  map) -> tap a seat -> camera sits there -> film plays.
- YouTube on the screen, playing while the camera moves: the real player iframe is placed with a CSS 3D matrix that
  follows the three.js camera, BEHIND a transparent WebGL canvas that has a hole where the screen is, so seats and walls
  pass in front correctly. Poster until it plays. Spike this first in Chromium + WebKit. Fallback if an engine fails: flat
  player laid over the screen rectangle once the camera is still. Seated views keep the screen clear of seats.
  Sound: starts from the visitor's tap; if the browser blocks it, start muted with a clear sound button.
- Films in `src/data/cinematic.json` (YouTube id, title, client). "Now showing" row under the hall: tap = that film on the
  same screen. Until the links come: a clearly marked placeholder, no invented titles.
- Seat map is for choosing the VIEW only. No prices, no fake "unavailable" seats. End button = WhatsApp "I want a
  cinematic ad like this".
- No IMAX name, no Marvel art. Wall letters DREAM TEAM (in a cinema, "DTS" reads as the DTS sound company); our logo mark
  on the headrests.
- Phones: portrait camera of its own (screen fills the width, 3-4 rows below), sideways drag = look, up/down = page scroll
  (touch-action pan-y), DPR cap 1.5, render only when something moves, stop when off screen. Stage height: read the
  svh/lvh notes in HANDOFF first. Add the stage id to Chrome.tsx `covered`.
- Reduced motion or no WebGL: still picture of the hall + normal player.

## Check before showing
Chromium + WebKit at 360/390/412/430, 360x640, 768, 1440; frame gaps during the pan; player rectangle = screen
rectangle in every seat; real iPhone (sound may need a second tap on the player there).

## Changed by the founder after seeing it (26-27 Dec, these win over the design above)
- Row A at the top = the last row; S by the screen (19 rows, A to S, seats up to both side walls). The seat map lies on the real 3D seats seen from above.
- No zoom on Play or on sitting down. Distance and angle as in a real cinema: one eye-like lens in all seats, front row
  about half a screen width away.
- A real multiplex: red cloth seats like his PVR photos (winged head rest, gold DTS, slim black arms), photographed wall
  panels and carpet, ceiling boards, speakers on the walls (none by the stage), no curtains, EXIT doors, people in the seats
  who all look at the screen.
- DREAM TEAM on both walls big, in the first font, gold (not blue). Film as large as the picture allows.
- A big hall is LONG: it goes back with a gentle slope. Not a higher ceiling and not steep rows ("mountain"). The screen
  fills the front wall and takes most of the width of the hall view, with rows of heads under it. Looking round turns the full 360 degrees.
- Projector light like in photos: soft, streaky, fading; never a box with hard edges.
- Lights go out by themselves on Play. No full screen button. No black gap under the hall.
- Phones: tap = buttons away, tap = back, with a one-time hint. "I want this ad" for every film.
- Film list = his second reel's looping 3D card deck, same motion and label style, in dark. Heading and its small line = the
  high-contrast capitals of his type screenshot, two staggered lines, small grey capitals at the right.
- The last box = a mini theatre with a film poster on its screen and hands that show what to tap. DTS uses no cameras: never
  show a camera or a film crew.
- Nothing may lie across the film, not even a one-pixel line.
