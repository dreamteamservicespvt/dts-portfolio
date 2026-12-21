"""Home "See our real ad videos" glass carousel data (founder ref reel "Glassy Carousel Animation", 21 Dec 2026).

Picks one link-shared Drive ad per client from src/data/client-videos.json, saves its Drive thumbnail as
public/adcards/<slug>.webp (so the cards never depend on Drive at runtime) and reads a vivid tint colour from it.
Writes src/data/ad-carousel.json. Run: python scripts/build-ad-carousel.py
"""
import colorsys
import io
import json
import pathlib
import urllib.request

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
VIDEOS = json.loads((ROOT / 'src/data/client-videos.json').read_text(encoding='utf8'))['videos']

# slug, index in client-videos.json, name, kind (en), kind (te). Order = carousel order (first = front card).
PICK = [
    ('dhana-lakshmi', 0, 'Dhana Lakshmi', 'Shopping mall', 'షాపింగ్ మాల్'),
    ('brightix', 0, 'Brightix', 'Cleaning products', 'క్లీనింగ్ ప్రొడక్ట్స్'),
    ('javani', 1, 'Javani Spiritual Hub', 'Dance workshop', 'డాన్స్ వర్క్‌షాప్'),
    ('rebuild-fitness', 0, 'Rebuild Fitness', 'Gym', 'జిమ్'),
    ('airavath', 0, 'AIRAVATH', 'Urban air mobility', 'ఎయిర్ మొబిలిటీ'),
    ('jemini-tiffins', 0, 'Jemini Tiffins', 'Tiffin centre', 'టిఫిన్ సెంటర్'),
    ('tata-life-insurance', 1, 'Tata AIA Life Insurance', 'Insurance', 'ఇన్సూరెన్స్'),
    ('lk-chemicals', 0, 'LK Chemicals', 'Water treatment', 'వాటర్ ట్రీట్‌మెంట్'),
    ('mandira-by-manepally', 1, 'Mandira by Manepally', 'Silver jewellery', 'సిల్వర్ జ్యువెలరీ'),
    ('gayatri-associates', 0, 'Gayatri Associates', 'Loans & real estate', 'లోన్స్ & రియల్ ఎస్టేట్'),
    ('swamy-real-estate', 0, 'Swamy Reality Developers', 'Real estate', 'రియల్ ఎస్టేట్'),
    ('indus-crop-care', 0, 'Indus Crop Care', 'Agriculture', 'వ్యవసాయం'),
    ('rpc-adoni', 0, 'Real Point Computer Education', 'Computer training', 'కంప్యూటర్ ట్రైనింగ్'),
    ('swethas-couture', 0, "Swetha's Couture", 'Fashion & tailoring', 'ఫ్యాషన్ & టైలరింగ్'),
]


def tint(img: Image.Image) -> str:
    """Dominant hue (18 bins, weighted by saturation^2) at a rich mid tone: the stage glow colour.
    Skin tones (hue 15-45 deg, low-mid saturation) count less so faces don't turn every poster brown."""
    small = img.convert('RGB').resize((48, 85))
    bins = [0.0] * 18
    for r, g, b in small.getdata():
        h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
        if not 0.15 < l < 0.85 or s < 0.2:
            continue
        w = s * s
        if 15 / 360 < h < 45 / 360:  # skin, gold and warm light: almost every poster has it, so it says little
            w *= 0.35 if s < 0.6 else 0.6
        bins[int(h * 18) % 18] += w
    best = max(range(18), key=lambda i: bins[i] + 0.5 * (bins[i - 1] + bins[(i + 1) % 18]))
    h = (best + 0.5) / 18
    r, g, b = colorsys.hls_to_rgb(h, 0.42, 0.62)
    return '#%02x%02x%02x' % (round(r * 255), round(g * 255), round(b * 255))


def main() -> None:
    out_dir = ROOT / 'public/adcards'
    out_dir.mkdir(exist_ok=True)
    data = ROOT / 'src/data/ad-carousel.json'
    old = {a['slug']: a for a in json.loads(data.read_text(encoding='utf8'))} if data.exists() else {}
    items = []
    for slug, idx, name, kind, kind_te in PICK:
        vid = VIDEOS[slug][idx]
        raw = urllib.request.urlopen(f'https://drive.google.com/thumbnail?id={vid}&sz=w1080', timeout=30).read()
        img = Image.open(io.BytesIO(raw)).convert('RGB')
        if img.width > 540:
            img = img.resize((540, round(img.height * 540 / img.width)), Image.LANCZOS)
        img.save(out_dir / f'{slug}.webp', 'WEBP', quality=80, method=6)
        items.append({'slug': slug, 'id': vid, 'name': name, 'kind': kind, 'kindTe': kind_te, 'tint': tint(img),
                      'poster': f'/adcards/{slug}.webp', 'w': img.width, 'h': img.height})
        if old.get(slug, {}).get('id') == vid and old[slug].get('video'):
            items[-1]['video'] = old[slug]['video']  # made by build-ad-clips.py
        print(slug, img.size, items[-1]['tint'])
    (ROOT / 'src/data/ad-carousel.json').write_text(json.dumps(items, ensure_ascii=False, indent=1) + '\n', encoding='utf8')


if __name__ == '__main__':
    main()
