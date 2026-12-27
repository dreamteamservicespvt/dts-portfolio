"""Fill each video's length (seconds) into scripts/video-durations.json and public/data/videos.json.
Reads only the mp4 header box 'mvhd' of each link-shared Drive file with HTTP range requests (start, else end of file).
Re-run safe: ids already in the cache are skipped. Usage: python scripts/fill-durations.py"""
import json, os, struct, time, urllib.request, concurrent.futures as cf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VID = os.path.join(ROOT, 'public/data/videos.json')
CACHE = os.path.join(ROOT, 'scripts/video-durations.json')
URL = 'https://drive.usercontent.google.com/download?id={}&export=download&confirm=t'

def mvhd(b):
    i = b.find(b'mvhd')
    if i < 0 or len(b) < i + 32: return None
    v, o = b[i + 4], i + 8
    ts, d = struct.unpack('>II', b[o + 8:o + 16]) if v == 0 else struct.unpack('>IQ', b[o + 16:o + 28])
    return round(d / ts, 1) if ts else None

def rng(fid, r):
    req = urllib.request.Request(URL.format(fid), headers={'User-Agent': 'Mozilla/5.0', 'Range': r})
    with urllib.request.urlopen(req, timeout=40) as x:
        return x.read()

def one(fid):
    for r in ('bytes=0-131071', 'bytes=-1048576'):
        for attempt in range(3):
            try:
                d = mvhd(rng(fid, r))
                if d: return fid, d
                break
            except Exception:
                time.sleep(2 + attempt * 3)
    return fid, None

vids = json.load(open(VID, encoding='utf-8'))
cache = json.load(open(CACHE, encoding='utf-8')) if os.path.exists(CACHE) else {}
todo = [v['id'] for v in vids if v['id'] not in cache]
print('todo', len(todo), flush=True)
with cf.ThreadPoolExecutor(6) as ex:
    for n, (fid, d) in enumerate(ex.map(one, todo), 1):
        if d: cache[fid] = d
        if n % 100 == 0:
            json.dump(cache, open(CACHE, 'w'), indent=0); print(n, 'done,', len(cache), 'known', flush=True)
json.dump(cache, open(CACHE, 'w'), indent=0)
for v in vids: v['duration'] = cache.get(v['id'])
json.dump(vids, open(VID, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('videos with length', sum(1 for v in vids if v['duration']), 'of', len(vids))
