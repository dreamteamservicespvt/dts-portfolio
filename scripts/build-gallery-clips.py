"""/ads/videos gallery: the ad plays INSIDE its frame (founder 23 Dec), so every business type needs a real <video>
of its newest ad, not the Drive preview. Same light copy as the Home carousel (scripts/build-ad-clips.py):
540x960 H.264 + AAC, faststart, uploaded to Cloudinary (unsigned preset) as dts-portfolio/gallery/<slug>.
Input: src/data/video-worlds.json (slug -> [newest Drive ids]). Output: src/data/video-gallery.json (slug -> url).
Re-run safe (skips slugs already in the output unless --force). Run under the heavy-job lock:
  FFMPEG=<ffmpeg.exe> python ~/.claude/ad-factory/tools/heavy.py -- python scripts/build-gallery-clips.py
"""
import json
import os
import pathlib
import subprocess
import sys
import tempfile
import time
import urllib.request
import uuid

ROOT = pathlib.Path(__file__).resolve().parent.parent
IDS = ROOT / 'src/data/video-worlds.json'
DATA = ROOT / 'src/data/video-gallery.json'
OUT = ROOT / 'assets-raw/adclips/gallery'
CLOUD, PRESET = 'dvmrhs2ek', 'dts_portfolio'
FF = os.environ.get('FFMPEG', 'ffmpeg')
force = '--force' in sys.argv


def download(file_id: str, dest: pathlib.Path) -> None:
    url = f'https://drive.usercontent.google.com/download?id={file_id}&export=download&confirm=t'
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=300) as r, open(dest, 'wb') as f:
        if 'text/html' in (r.headers.get('content-type') or ''):
            raise RuntimeError('Drive returned a page, not the video (not link-shared?)')
        while chunk := r.read(1 << 20):
            f.write(chunk)


def encode(src: pathlib.Path, dest: pathlib.Path) -> None:
    subprocess.run([
        FF, '-v', 'error', '-y', '-i', str(src),
        '-vf', 'scale=540:960:force_original_aspect_ratio=increase,crop=540:960,setsar=1',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '29', '-maxrate', '1600k', '-bufsize', '3200k', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '96k', '-ac', '2', '-movflags', '+faststart', str(dest),
    ], check=True)


def upload(path: pathlib.Path, slug: str) -> str:
    boundary = uuid.uuid4().hex
    parts = []
    for k, v in (('upload_preset', PRESET), ('public_id', f'dts-portfolio/gallery/{slug}')):
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{slug}.mp4"\r\nContent-Type: video/mp4\r\n\r\n'.encode())
    parts.append(path.read_bytes())
    parts.append(f'\r\n--{boundary}--\r\n'.encode())
    req = urllib.request.Request(f'https://api.cloudinary.com/v1_1/{CLOUD}/video/upload', data=b''.join(parts),
                                 headers={'Content-Type': f'multipart/form-data; boundary={boundary}'})
    with urllib.request.urlopen(req, timeout=600) as r:
        return json.load(r)['secure_url']


def main() -> None:
    ids = json.loads(IDS.read_text(encoding='utf8'))
    out = json.loads(DATA.read_text(encoding='utf8')) if DATA.exists() else {}
    OUT.mkdir(parents=True, exist_ok=True)
    fails = []
    with tempfile.TemporaryDirectory() as tmp:
        for slug, lst in ids.items():
            if out.get(slug) and not force:
                continue
            clip = OUT / f'{slug}.mp4'
            try:
                if not clip.exists() or force:
                    last = None
                    for vid in lst:  # newest first; an unshared or broken file falls through to the next ad
                        raw = pathlib.Path(tmp) / f'{slug}.src'
                        try:
                            download(vid, raw)
                            encode(raw, clip)
                            last = None
                            break
                        except Exception as e:  # noqa: BLE001
                            last = e
                            time.sleep(2)
                        finally:
                            raw.unlink(missing_ok=True)
                    if last:
                        raise last
                out[slug] = upload(clip, slug)
                DATA.write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
                print(slug, round(clip.stat().st_size / 1e6, 1), 'MB', flush=True)
            except Exception as e:  # noqa: BLE001
                fails.append(slug)
                print('FAIL', slug, e, flush=True)
    print('done', len(out), 'clips; failed:', fails, flush=True)


if __name__ == '__main__':
    main()
