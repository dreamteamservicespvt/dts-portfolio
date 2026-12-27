"""Build public/data/videos.json (fetched lazily by /ads/videos) + src/data/video-cats.json (tiny, bundled: counts for chips/SEO) from the harvested Drive listing + drive-sort logs.
Order: latest to oldest by the ORIGINAL video's Drive date (copies are dated 16-17 Dec)."""
import json, csv, glob, re, os
H = os.path.dirname(os.path.abspath(__file__)); DS = r"D:/dts ads/drive-sort"
raw = json.load(open(f"{H}/drive-raw.json", encoding='utf-8'))
folders = {f['id']: f['title'] for f in json.load(open(f"{H}/drive-folders.json", encoding='utf-8')) if not f.get('excluded')}
orig = {v['id']: v for v in json.load(open(f"{DS}/videos.json", encoding='utf-8'))}
link = {}  # copyId -> (origId, note)
for r in csv.DictReader(open(f"{DS}/copied.csv", encoding='utf-8')):
    link[r['newId']] = (r['id'], '')
for p in glob.glob(f"{DS}/final_waves/*.tsv") + glob.glob(f"{DS}/*.tsv"):
    for line in open(p, encoding='utf-8-sig'):
        parts = line.rstrip('\n').split('\t')
        if len(parts) < 4: continue
        for m in re.finditer(r'copy\s+([\w-]{20,})', parts[-1]):
            link[m.group(1)] = (parts[0].strip(), parts[-1])
bysize = {}
for v in orig.values():
    bysize.setdefault((v.get('fileSize'), v.get('title','').strip().lower()), v['id'])
    bysize.setdefault((v.get('fileSize'), None), v['id'])
notes = {}
for r in csv.DictReader(open(f"{DS}/final_review.csv", encoding='utf-8')):
    notes[r['fileId']] = r.get('reason', '')
PHONE = re.compile(r'(\+?91[\s-]?)?\b\d[\d\s-]{8,}\d\b')
def label(note, cat):
    note = re.sub(r';?\s*copy\s+[\w-]{20,}', '', note or '')
    bits = [b.strip() for b in note.split(',') if b.strip()]
    # skip the first clause (usually the business / person name); keep a short "what it is" phrase
    for b in bits[1:]:
        b = PHONE.sub('', b).strip(' .;:-')
        if 4 <= len(b) <= 48 and not re.search(r'\b(phone|ph|mob|call|whatsapp|dr\.?|mr\.?|mrs\.?|ms\.?|sir|garu)\b', b, re.I) and not re.search(r'\d{5,}', b):
            return b[0].upper() + b[1:]
    return f"{cat} ad"
# lengths read by scripts/fill-durations.py (mp4 header only); run it again after adding videos
DUR = json.load(open(f"{H}/video-durations.json", encoding='utf-8')) if os.path.exists(f"{H}/video-durations.json") else {}
out = []
for f in raw:
    cat = folders[f['parentId']]
    oid, note = link.get(f['id'], (None, ''))
    if not oid:
        oid = bysize.get((f.get('fileSize'), f.get('title','').strip().lower())) or bysize.get((f.get('fileSize'), None))
    o = orig.get(oid) if oid else None
    if not note and oid: note = notes.get(oid, '')
    date = (o or {}).get('createdTime') or f.get('createdTime')
    out.append({"id": f['id'], "title": f"{cat} ad", "category": cat, "date": date[:10] if date else None,
                "dateSource": "original" if o else "copy", "sizeMB": round(int(f.get('fileSize', 0)) / 1e6, 1),
                "thumbnail": f"https://drive.google.com/thumbnail?id={f['id']}&sz=w480",
                "embed": f"https://drive.google.com/file/d/{f['id']}/preview", "duration": DUR.get(f['id'])})
out.sort(key=lambda v: (v['dateSource'] == 'original', v['date'] or ''), reverse=True)
ROOT = os.path.dirname(H)
os.makedirs(f"{ROOT}/public/data", exist_ok=True)
json.dump(out, open(f"{ROOT}/public/data/videos.json", 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
slug = lambda c: re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', c.lower()))
cats = {}
for v in out:
    c = cats.setdefault(v['category'], {"category": v['category'], "slug": slug(v['category']), "count": 0, "latest": None})
    c['count'] += 1
    if v['date'] and (not c['latest'] or v['date'] > c['latest']): c['latest'] = v['date']
cat_list = sorted(cats.values(), key=lambda c: -c['count'])
json.dump({"total": len(out), "categories": cat_list}, open(f"{ROOT}/src/data/video-cats.json", 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
from collections import Counter
print(len(out), Counter(v['dateSource'] for v in out), out[0]['date'], out[-1]['date'])
print(Counter(v['title'] == f"{v['category']} ad" for v in out))
for v in out[:8]: print(v['date'], v['category'], '|', v['title'])
