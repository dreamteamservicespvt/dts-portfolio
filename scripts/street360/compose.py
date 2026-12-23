"""Clean 360 strip -> final strip: road labels erased, holes filled, our three DTS signboards (founder's photo) put on the
real building, at 2x the strip's resolution so the board text stays sharp.
usage: python compose.py <workdir>   (needs pano_raw.png, holes.png, cams.json, office_boards.png)
"""
import sys, os, json
import cv2
import numpy as np

wd = sys.argv[1]
pano = cv2.imread(os.path.join(wd, 'pano_raw.png'))
hole = cv2.imread(os.path.join(wd, 'holes.png'), 0) > 0
meta = json.load(open(os.path.join(wd, 'cams.json')))
EL = meta['EL']
PH, PW = hole.shape

# 1. Google's street-name labels painted on the road: bright strokes on the grey road, erased from their surroundings
lab = np.zeros((PH, PW), np.uint8)
g = cv2.cvtColor(pano, cv2.COLOR_BGR2GRAY)
bg = cv2.medianBlur(g, 41)
for x0, y0, x1, y1 in [(716, 572, 814, 714), (2226, 556, 2299, 600), (2201, 600, 2299, 692)]:
    d = g[y0:y1, x0:x1].astype(np.int16) - bg[y0:y1, x0:x1].astype(np.int16)
    lab[y0:y1, x0:x1] = (np.abs(d) > 13).astype(np.uint8) * 255
lab = cv2.morphologyEx(lab, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
lab = cv2.dilate(lab, np.ones((7, 7), np.uint8))
keep = np.zeros_like(lab)
for x0, y0, x1, y1 in [(716, 572, 814, 714), (2201, 556, 2299, 692)]:
    keep[y0 - 4:y1 + 4, x0 - 4:x1 + 4] = 255
lab &= keep
pano = cv2.inpaint(pano, lab, 12, cv2.INPAINT_TELEA)
# smooth the filled road (the fill leaves streaks) and give it back a little of the asphalt grain
lm = cv2.GaussianBlur(lab.astype(np.float32) / 255, (0, 0), 3)[..., None]
grain = np.random.default_rng(7).normal(0, 2.2, pano.shape[:2])[..., None]
pano = np.clip(pano * (1 - lm) + (cv2.GaussianBlur(pano, (0, 0), 4) + grain) * lm, 0, 255).astype(np.uint8)
cv2.imwrite(os.path.join(wd, 'labels_mask.png'), lab)

# 2. holes above / below what the recording saw: carry the last seen row on, softly blurred (frames stay inside anyway)
filled = pano.copy()
valid = ~hole
for x in range(PW):
    c = np.where(valid[:, x])[0]
    if not len(c):
        continue
    t, b = c.min(), c.max()
    filled[:t, x] = pano[t + 2, x]
    filled[b + 1:, x] = pano[b - 2, x]
soft = cv2.GaussianBlur(filled, (0, 0), 9)
m = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 4)[..., None]
pano = (filled * (1 - m) + soft * m).astype(np.uint8)

# 3. 2x strip (the Google part is soft anyway; this is so the boards keep their letters)
S = 2
pano2 = cv2.resize(pano, (PW * S, PH * S), interpolation=cv2.INTER_CUBIC)
P2H, P2W = pano2.shape[:2]

# 4. the boards. Placed in the "gate view" V (yaw 0, pitch 4, f 758.4, 1400 x 900) where the photo was lined up with the
#    building by hand (door, gate, windows): photo -> V is x 70.26 + 1.4019 px, y 142.19 + 1.18497 py. Boards keep their
#    own shape (one scale), main board on the balcony front with the rafters showing under it, the two lower boards
#    standing on the boundary wall (bottom = the wall's top, V y 603) like in the photo.
photo = cv2.imread(os.path.join(wd, 'office_boards.png'))
BOARDS = {'main': (167, 61, 729, 166), 'left': (46, 281, 341, 419), 'right': (587, 281, 1026, 419)}
s = float(np.sqrt(1.40190 * 1.18497))
fitx = lambda px: 70.26 + 1.40190 * px
place = {}
for k, (x0, y0, x1, y1) in BOARDS.items():
    w, h = (x1 - x0) * s, (y1 - y0) * s
    cx = fitx((x0 + x1) / 2) + (10 if k == 'main' else 0)
    cy = 283 - h / 2 if k == 'main' else 603 - h / 2
    place[k] = (cx, cy)
VF, VW, VH, VP = 474 * 1.6, 1400, 900, np.radians(4)
# pano2 pixels of the region round the gate -> V pixels
U0, U1 = int(P2W * (0.5 - 75 / 360)), int(P2W * (0.5 + 75 / 360))
V0, V1 = 0, P2H
uu, vv = np.meshgrid(np.arange(U0, U1), np.arange(V0, V1))
th = (uu + 0.5) / P2W * 2 * np.pi - np.pi
ph = EL - (vv + 0.5) / P2H * 2 * EL
d = np.stack([np.cos(ph) * np.sin(th), -np.sin(ph), np.cos(ph) * np.cos(th)], -1)
Rx = np.array([[1, 0, 0], [0, np.cos(VP), -np.sin(VP)], [0, np.sin(VP), np.cos(VP)]])
c = d @ Rx  # = (Rx^T d) per pixel
ok = c[..., 2] > 0.2
Vx = np.where(ok, VF * c[..., 0] / np.maximum(c[..., 2], 1e-6) + VW / 2 - 0.5, -1e5)
Vy = np.where(ok, VF * c[..., 1] / np.maximum(c[..., 2], 1e-6) + VH / 2 - 0.5, -1e5)
region = pano2[V0:V1, U0:U1].astype(np.float32)
shadow = np.zeros(region.shape[:2], np.float32)
for k, (x0, y0, x1, y1) in BOARDS.items():
    cx, cy = place[k]
    px = (x0 + x1) / 2 + (Vx - cx) / s
    py = (y0 + y1) / 2 + (Vy - cy) / s
    # inside the board, with a one-pixel soft edge (in photo pixels)
    a = np.clip(np.minimum.reduce([px - x0, x1 - 1 - px, py - y0, y1 - 1 - py]) + 0.5, 0, 1).astype(np.float32)
    img = cv2.remap(photo, px.astype(np.float32), py.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    region = region * (1 - a[..., None]) + img.astype(np.float32) * a[..., None]
    # a soft contact shadow just under the board (on the wall / the porch)
    under = np.clip(1 - np.abs(py - (y1 + 4)) / 8, 0, 1) * ((px > x0 + 4) & (px < x1 - 4))
    shadow = np.maximum(shadow, under.astype(np.float32) * (1 - a))
region *= (1 - 0.28 * cv2.GaussianBlur(shadow, (0, 0), 2))[..., None]
pano2[V0:V1, U0:U1] = np.clip(region, 0, 255).astype(np.uint8)
cv2.imwrite(os.path.join(wd, 'pano_final.png'), pano2)
json.dump({**meta, 'PW2': P2W, 'PH2': P2H, 'S': S, 'place': place, 'boards': BOARDS}, open(os.path.join(wd, 'final.json'), 'w'))
print('final strip', P2W, 'x', P2H)
