"""Copy each meal's photo into public/photos as a small JPEG for the tiles.

Hotlinking Wikimedia made the grid slow to fill. The original stays linked
from the meal's page for credit. Run after adding meals:

    python3 -I scripts/fetch_photos.py
"""
import json
import re
import shutil
import subprocess
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MEALS = ROOT / 'src/data/meals.json'
OUT = ROOT / 'public/photos'
UA = 'ObamaEatsBot/0.1 (local research site; python urllib)'


def slug(s: str) -> str:
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def download(url: str) -> bytes:
    """Fetch an image, waiting and retrying when Wikimedia says too many requests."""
    # The site shows 720px, so ask Commons for its 1280px copy, not the original:
    # originals run to 4000px and Wikimedia throttles them hard.
    hit = re.match(r'(https://upload\.wikimedia\.org/wikipedia/commons)/([0-9a-f]/[0-9a-f]{2})/([^/]+\.(?:jpe?g|png))$', url, re.I)
    if hit:
        base, path, name = hit.groups()
        url = f'{base}/thumb/{path}/{name}/1280px-{name}'
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                if not r.headers.get('Content-Type', '').startswith('image/'):
                    raise ValueError(f"not an image: {r.headers.get('Content-Type')}")
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 4:
                raise
            time.sleep(15 * (attempt + 1))
    raise RuntimeError('unreachable')


def shrink(dest: Path) -> None:
    """720px on the long side, JPEG. sips on macOS; ffmpeg elsewhere."""
    if shutil.which('sips'):
        subprocess.run(
            ['sips', '-Z', '720', '-s', 'format', 'jpeg', '-s', 'formatOptions', '78', str(dest), '--out', str(dest)],
            check=True, capture_output=True,
        )
        return
    if not shutil.which('ffmpeg'):
        raise RuntimeError('need sips or ffmpeg to resize photos')
    tmp = dest.with_suffix('.shrunk.jpg')
    subprocess.run(
        [
            'ffmpeg', '-y', '-i', str(dest),
            '-vf', "scale='if(gt(iw,ih),min(720,iw),-2)':'if(gt(iw,ih),-2,min(720,ih))'",
            '-q:v', '4', str(tmp),
        ],
        check=True, capture_output=True,
    )
    tmp.replace(dest)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    meals = json.loads(MEALS.read_text())
    failed = []
    for m in meals:
        img = m.get('image')
        if not img:
            continue
        # Some meals share one photo, so a file under another name is not missing.
        if img.get('local') and (ROOT / 'public' / img['local']).exists():
            continue
        name = f"{m['date']}-{slug(m['venue'])}.jpg"
        dest = OUT / name
        if not dest.exists():
            try:
                dest.write_bytes(download(img['url']))
                shrink(dest)
                time.sleep(3)
            except Exception as e:  # noqa: BLE001
                failed.append((name, str(e)))
                dest.unlink(missing_ok=True)
                continue
        img['local'] = f'photos/{name}'
    MEALS.write_text(json.dumps(meals, ensure_ascii=False, indent=1) + '\n')
    print(f"{sum(1 for m in meals if m.get('image') and m['image'].get('local'))} local photos")
    for name, err in failed:
        print('FAILED', name, err, file=sys.stderr)


if __name__ == '__main__':
    main()
