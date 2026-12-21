"""List free photos on Wikimedia Commons for meals that still need a real one.

    python3 -I scripts/find_photos.py [start-date]

Covers meals with no photo and meals whose photo is a stand-in ("standIn":
true in meals.json). White House photos are named by date (P080810PS-1702),
so this asks Commons for every file from the day of each meal and prints the
captions. It changes nothing: pick by eye, then edit meals.json and run
fetch_photos.py. One slow request at a time, because Commons blocks faster use.
If it is blocked, wait an hour and pass the last date printed to carry on.
"""
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

MEALS = Path(__file__).resolve().parent.parent / 'src/data/meals.json'
UA = 'ObamaEatsBot/0.2 (photo lookup; python urllib)'


def photos(day: str) -> list[tuple[str, str]] | None:
    y, mm, dd = day.split('-')
    url = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({
        'action': 'query', 'format': 'json', 'list': 'allimages', 'ailimit': 50,
        'aiprefix': f'P{mm}{dd}{y[2:]}', 'aiprop': 'url|extmetadata', 'aiextmetadatafilter': 'ImageDescription'})
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=40) as r:
                answer = json.load(r)
            # A busy server answers 200 with an error inside: not "no photos".
            if 'error' in answer:
                time.sleep(10 * (attempt + 1))
                continue
            found = answer.get('query', {}).get('allimages', [])
            break
        except urllib.error.HTTPError as e:
            time.sleep(int(e.headers.get('Retry-After') or 10 * (attempt + 1)))
        except OSError:
            time.sleep(10)
    else:
        return None
    text = lambda p: re.sub('<[^>]+>', '', p.get('extmetadata', {}).get('ImageDescription', {}).get('value', ''))
    # Holiday snaps from cameras that number files P1010090 share the prefix.
    return [(p['name'], text(p).replace('\n', ' ')) for p in found if 'White House' in text(p)]


def main() -> None:
    start = sys.argv[1] if len(sys.argv) > 1 else ''
    need: dict[str, list[str]] = {}
    for m in json.loads(MEALS.read_text()):
        if (not m.get('image') or m['image'].get('standIn')) and m['date'] >= start:
            need.setdefault(m['date'], []).append(f"{m['venue']} ({'stand-in' if m.get('image') else 'no photo'})")
    print(f'{len(need)} days to look up')
    for day, venues in need.items():
        found = photos(day)
        print(f"\n{day}  {'; '.join(venues)}", flush=True)
        if found is None:
            print(f'Commons is refusing requests. Try later from {day}.')
            return
        for name, text in found:
            print(f'  {name} | {text[:220]}')
        time.sleep(2)


if __name__ == '__main__':
    main()
