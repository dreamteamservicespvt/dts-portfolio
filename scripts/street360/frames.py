"""Final strip -> the scroll frames for the footer: one full turn on the spot, frame 0 = our office with the DTS boards.
usage: python frames.py <workdir> <out dir (public/footer/street360)> [count] [laptop q] [phone q]
"""
import sys, os, json, time
import cv2
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from views import Pano

wd, out = sys.argv[1], sys.argv[2]
N = int(sys.argv[3]) if len(sys.argv) > 3 else 72
QL = int(sys.argv[4]) if len(sys.argv) > 4 else 72
QP = int(sys.argv[5]) if len(sys.argv) > 5 else 72
meta = json.load(open(os.path.join(wd, 'final.json')))
P = Pano(cv2.imread(os.path.join(wd, 'pano_final.png')), meta)
OFFICE = 5.0  # yaw (deg) that centres the three boards


def smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


# (w, h, focal at the office, focal on the street, pitch at the office, pitch on the street)
SETS = {'l': (1120, 840, 470.0, 578.0, 5.0, 0.0, QL), 'p': (600, 800, 330.0, 550.0, 4.0, 0.0, QP)}
sizes = {}
ONLY = sys.argv[6] if len(sys.argv) > 6 else 'lp'
for key, (w, h, f0, f1, p0, p1, q) in SETS.items():
    if key not in ONLY:
        continue
    os.makedirs(os.path.join(out, key), exist_ok=True)
    total = 0
    for i in range(N):
        yaw = OFFICE + 360.0 * i / N
        d = abs(((yaw - OFFICE) + 180) % 360 - 180)  # how far from the office, 0..180
        k = smooth((d - 6) / 34)
        f, pitch = f0 + (f1 - f0) * k, p0 + (p1 - p0) * k
        big = P.view(w * 3 // 2, h * 3 // 2, f * 1.5, yaw, pitch)  # 1.5x the size, then down: no shimmer
        img = cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA)
        os.makedirs(os.path.join(wd, 'png_' + key), exist_ok=True)
        cv2.imwrite(os.path.join(wd, 'png_' + key, f'{i:03d}.png'), img)
        fn = os.path.join(out, key, f'{i:03d}.webp')
        Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB)).save(fn, 'WEBP', quality=q, method=6)
        total += os.path.getsize(fn)
    sizes[key] = total
    print(key, N, 'frames', round(total / 1e6, 2), 'MB')
json.dump({
    'count': N,
    'laptop': {'dir': 'l', 'w': 1120, 'h': 840},
    'phone': {'dir': 'p', 'w': 600, 'h': 800},
    'credit': 'Imagery © 2026 Google',
    'loop': True,
    'v': int(time.time()),
    'motion': 'pan on the spot at our gate, turning right one full circle (360/count degrees a frame)',
    'office': 0,
    'boards': 'frames 0-7 and the last 7 show the office with the DTS boards; 0 faces the gate',
}, open(os.path.join(out, 'frames.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
