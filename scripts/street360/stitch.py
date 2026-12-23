"""Stitch chosen frames of the founder's Street View screen recording into one clean 360 strip (equirectangular).
usage: python stitch.py <video> <workdir>
"""
import sys, os, json
import cv2
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cursor

src, wd = sys.argv[1], sys.argv[2]
REST = [120, 300, 384, 440, 495, 540, 600, 650, 750]
MOVE = [243, 255, 357, 363, 399, 462, 468, 507, 513, 552, 561, 570, 576]
PICK = sorted(REST + MOVE)
cap = cv2.VideoCapture(src)
got = {}
i = 0
while True:
    ok, f = cap.read()
    if not ok or i > PICK[-1]: break
    if i in PICK: got[i] = f[132:1080].copy()
    i += 1
imgs = [got[i] for i in PICK]
wts = [1.0 if i in REST else 0.45 for i in PICK]
N = len(imgs)
H0, W0 = imgs[0].shape[:2]
cursor.load(wd)
UI = [(0, 0, 520, 100), (1820, 0, 1920, 100), (0, 0, 1920, 8)]
masks = []
for k, im in enumerate(imgs):
    m = np.full((H0, W0), 255, np.uint8)
    hits = cursor.find(im)
    boxes = list(UI)
    for _, _, x, y, w, h in hits:
        boxes.append((max(0, x - 120), max(0, y - 65), x + w + 75, y + h + 50))
    for x0, y0, x1, y1 in boxes:
        m[y0:y1, x0:x1] = 0
    masks.append(m)
    print('frame', PICK[k], 'cursor', [(n, x, y) for n, _, x, y, _, _ in hits])
    cv2.imwrite(os.path.join(wd, f'pick{PICK[k]:03d}.jpg'), cv2.resize(cv2.bitwise_and(im, im, mask=m), (640, 316)), [cv2.IMWRITE_JPEG_QUALITY, 80])

# --- camera estimation (pure rotation: Google renders every view from one photo sphere)
sift = cv2.SIFT_create(5000)
feats = [cv2.detail.computeImageFeatures2(sift, im, m) for im, m in zip(imgs, masks)]
matcher = cv2.detail.BestOf2NearestMatcher(False, 0.3)
pm = matcher.apply2(feats)
matcher.collectGarbage()
for i in range(N):
    print('links', PICK[i], [PICK[j] for j in range(N) if j != i and pm[i * N + j].confidence > 1.0])
keep = cv2.detail.leaveBiggestComponent(feats, pm, 1.0)
keep = [int(x) for x in np.array(keep).ravel()]
print('kept', keep)
assert len(keep) == N, 'some views did not connect: ' + str(sorted(set(range(N)) - set(keep)))
est = cv2.detail.HomographyBasedEstimator()
ok, cams = est.apply(feats, pm, None)
assert ok
for c in cams:
    c.R = c.R.astype(np.float32)
ba = cv2.detail.BundleAdjusterRay()
ba.setConfThresh(1.0)
rm = np.zeros((3, 3), np.uint8)
rm[0, 0] = rm[0, 1] = rm[0, 2] = rm[1, 1] = rm[1, 2] = 1
ba.setRefinementMask(rm)
ok, cams = ba.apply(feats, pm, cams)
assert ok
Rs = cv2.detail.waveCorrect([np.copy(c.R) for c in cams], cv2.detail.WAVE_CORRECT_HORIZ)
Ks = [c.K().astype(np.float64) for c in cams]
for k in range(N):
    a = Rs[k] @ np.linalg.inv(Ks[k]) @ np.array([W0 / 2, H0 / 2, 1.0])
    print(f'view {k} (frame {PICK[k]}): focal {cams[k].focal:7.1f} aspect {cams[k].aspect:.3f} yaw {np.degrees(np.arctan2(a[0], a[2])):7.1f} '
          f'pitch {np.degrees(np.arctan2(-a[1], np.hypot(a[0], a[2]))):6.1f}')

# yaw 0 = straight at our gate (view 0, the gate is at about x 860, y 760 of the crop)
g0 = PICK.index(120)
g = Rs[g0] @ np.linalg.inv(Ks[g0]) @ np.array([862.0, 700.0, 1.0])
yaw0 = float(np.arctan2(g[0], g[2]))

# --- render the equirectangular strip with a wrap: yaw -180..180 around the gate, elevation +EL..-EL
fmax = max(c.focal for c in cams)
PW = int(sys.argv[3]) if len(sys.argv) > 3 else int(round(2 * np.pi * fmax / 16) * 16)
EL = np.radians(62)
PH = int(round(PW * (2 * EL) / (2 * np.pi)))
u = (np.arange(PW, dtype=np.float64) + 0.5) / PW * 2 * np.pi - np.pi + yaw0
v = EL - (np.arange(PH, dtype=np.float64) + 0.5) / PH * 2 * EL
th, ph = np.meshgrid(u, v)
dirs = np.stack([np.cos(ph) * np.sin(th), -np.sin(ph), np.cos(ph) * np.cos(th)], axis=-1)  # image y is down
acc = np.zeros((PH, PW, 3), np.float64)
wsum = np.zeros((PH, PW), np.float64)
best = np.zeros((PH, PW), np.float64)
own = np.full((PH, PW), -1, np.int16)
for k in range(N):
    P = dirs @ (Ks[k] @ Rs[k].T).T
    z = P[..., 2]
    with np.errstate(divide='ignore', invalid='ignore'):
        mx = np.where(z > 1e-6, P[..., 0] / z, -1e5).astype(np.float32)
        my = np.where(z > 1e-6, P[..., 1] / z, -1e5).astype(np.float32)
    # feather weight: distance to the nearest edge or masked area, sharper views (bigger focal) count more
    dist = cv2.distanceTransform(masks[k], cv2.DIST_L2, 5)
    dist = np.minimum(dist / 60.0, 1.0).astype(np.float32)
    wk = cv2.remap(dist, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0).astype(np.float64)
    wk *= (cams[k].focal / fmax) ** 2 * wts[k]
    im = cv2.remap(imgs[k], mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=0).astype(np.float64)
    wk = wk ** 4
    acc += im * wk[..., None]
    wsum += wk
    sel = wk > best
    best[sel] = wk[sel]
    own[sel] = k
pano = (acc / np.maximum(wsum, 1e-12)[..., None]).clip(0, 255).astype(np.uint8)
hole = (wsum < 1e-9).astype(np.uint8) * 255
print('pano', PW, 'x', PH, 'holes px', int((hole > 0).sum()))
cv2.imwrite(os.path.join(wd, 'pano_raw.png'), pano)
cv2.imwrite(os.path.join(wd, 'holes.png'), hole)
json.dump({'yaw0': yaw0, 'PW': PW, 'PH': PH, 'EL': float(EL),
           'pick': PICK, 'cams': [{'K': Ks[k].tolist(), 'R': np.asarray(Rs[k]).tolist(), 'focal': cams[k].focal} for k in range(N)]},
          open(os.path.join(wd, 'cams.json'), 'w'))
