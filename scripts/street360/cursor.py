"""Find the mouse cursor (arrow / hand / move-cross sprites) in a 1920x948 crop of the recording."""
import cv2, numpy as np, os
HERE = os.path.dirname(os.path.abspath(__file__))
def _tmpl(img, box):
    x0, y0, x1, y1 = box
    c = cv2.cvtColor(img[y0:y1, x0:x1], cv2.COLOR_BGR2GRAY)
    white = (c > 225).astype(np.uint8)
    near = cv2.dilate(white, np.ones((5, 5), np.uint8))
    black = ((c < 60) & (near > 0)).astype(np.uint8)
    m = ((white | black) * 255).astype(np.uint8)
    ys, xs = np.where(m > 0)
    c, m = c[ys.min():ys.max() + 1, xs.min():xs.max() + 1], m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    return c.astype(np.float32), m.astype(np.float32) / 255
TEMPLATES = []
def load(wd):
    global TEMPLATES
    a = cv2.imread(os.path.join(wd, 'm16.8.png'))
    x = cv2.imread(os.path.join(wd, 'm8.4.png'))
    h = cv2.imread(os.path.join(wd, 'rest0.png'))
    TEMPLATES = [('arrow',) + _tmpl(a, (1228, 578, 1268, 628)), ('cross',) + _tmpl(x, (792, 412, 842, 462)), ('hand',) + _tmpl(h, (905, 520, 950, 575))]
    return TEMPLATES
def find(img, thr=4000.0):
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
    hits = []
    for name, t, m in TEMPLATES:
        r = cv2.matchTemplate(g, t, cv2.TM_SQDIFF, mask=m) / m.sum()
        v, _, loc, _ = cv2.minMaxLoc(r)
        if v < thr:
            hits.append((name, round(float(v), 1), loc[0], loc[1], t.shape[1], t.shape[0]))
    return hits
if __name__ == '__main__':
    import sys
    wd = sys.argv[1]
    for n, t, m in load(wd):
        print(n, t.shape, int(m.sum()))
    for f in sys.argv[2:]:
        print(f, find(cv2.imread(os.path.join(wd, f))))
