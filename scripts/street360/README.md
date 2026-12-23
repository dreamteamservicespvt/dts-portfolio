# Footer 360 (Street View) frames

Source: the founder's screen recording of Google's 360 view of our gate (23 Dec 2026),
`C:\Users\Latitude\Videos\Captures\The Dream Team Services Inc - Google Chrome 2026-12-23 14-14-13.mp4`,
plus his photo of the office with the DTS signboards (`assets-raw/street360/office_boards.png`).

Run from a work folder holding copies of `assets-raw/street360/*` (the cursor templates `m16.8.png`, `m8.4.png`,
`rest0.png` and `office_boards.png`); each step writes its output there:

1. `python stitch.py <video> <work>`: picks 22 frames (9 pauses + 13 mid-drag), finds and masks the mouse cursor and
   Google's overlay, estimates the camera turns, writes the 360 strip `pano_raw.png` (+ `holes.png`, `cams.json`).
2. `python compose.py <work>`: erases Google's road labels, fills the unseen top/bottom, doubles the size and puts
   the three DTS boards from the photo onto the real building (`pano_final.png`, `final.json`).
3. `python frames.py <work> public/footer/street360 60 40 42`: one full turn (6 degrees a frame), frame 0 = our office
   with the boards; laptop 1120x840 (~3.5 MB), phone 600x800 (~2 MB). frames.json is written next to the frames.

Heavy steps: run them through `~/.claude/ad-factory/tools/heavy.py`. Keep "Imagery © 2026 Google" shown on the frames.
