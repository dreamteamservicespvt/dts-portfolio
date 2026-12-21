"""Home glass carousel: the ads play INSIDE the card (founder 21 Dec), so they need a real <video>, not the Drive
preview (Drive's player draws a small video with black bars in a narrow card, worst on phones).

For each card in src/data/ad-carousel.json: download the link-shared Drive file, make a light 540x960 H.264 copy
(assets-raw/adclips/<slug>.mp4, git-ignored), upload it to Cloudinary (unsigned preset, dts-portfolio/ads/<slug>)
and write its URL into ad-carousel.json as "video". Re-run safe: skips cards that already have "video" (--force).
Run under the heavy-job lock:  python ~/.claude/ad-factory/tools/heavy.py -- python scripts/build-ad-clips.py
"""
import json
import pathlib
import subprocess
import sys
import tempfile
import urllib.request
import uuid

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / 'src/data/ad-carousel.json'
OUT = ROOT / 'assets-raw/adclips'
CLOUD, PRESET = 'dvmrhs2ek', 'dts_portfolio'
force = '--force' in sys.argv


def download(file_id: str, dest: pathlib.Path) -> None:
    url = f'https://drive.usercontent.google.com/download?id={file_id}&export=download&confirm=t'
    with urllib.request.urlopen(url, timeout=120) as r, open(dest, 'wb') as f:
        if 'text/html' in (r.headers.get('content-type') or ''):
            raise RuntimeError('Drive returned a page, not the video (not link-shared?)')
        while chunk := r.read(1 << 20):
            f.write(chunk)


def encode(src: pathlib.Path, dest: pathlib.Path) -> None:
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-i', str(src),
        '-vf', 'scale=540:960:force_original_aspect_ratio=increase,crop=540:960,setsar=1',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '29', '-maxrate', '1600k', '-bufsize', '3200k', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '96k', '-ac', '2', '-movflags', '+faststart', str(dest),
    ], check=True)


def upload(path: pathlib.Path, slug: str) -> str:
    boundary = uuid.uuid4().hex
    parts = []
    for k, v in (('upload_preset', PRESET), ('public_id', f'dts-portfolio/ads/{slug}')):
        parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{slug}.mp4"\r\nContent-Type: video/mp4\r\n\r\n'.encode())
    parts.append(path.read_bytes())
    parts.append(f'\r\n--{boundary}--\r\n'.encode())
    req = urllib.request.Request(f'https://api.cloudinary.com/v1_1/{CLOUD}/video/upload', data=b''.join(parts),
                                 headers={'Content-Type': f'multipart/form-data; boundary={boundary}'})
    with urllib.request.urlopen(req, timeout=300) as r:
        return json.load(r)['secure_url']


def main() -> None:
    ads = json.loads(DATA.read_text(encoding='utf8'))
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for a in ads:
            if a.get('video') and not force:
                continue
            clip = OUT / f"{a['slug']}.mp4"
            if not clip.exists() or force:
                raw = pathlib.Path(tmp) / f"{a['slug']}.src"
                download(a['id'], raw)
                encode(raw, clip)
                raw.unlink()
            a['video'] = upload(clip, a['slug'])
            DATA.write_text(json.dumps(ads, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
            print(a['slug'], round(clip.stat().st_size / 1e6, 1), 'MB', a['video'], flush=True)


if __name__ == '__main__':
    main()
