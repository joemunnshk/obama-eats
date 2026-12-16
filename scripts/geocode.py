"""Give every meal a map position, stored in src/data/places.json.

    python3 -I scripts/geocode.py

Keyed by "venue|city|region|country", so a place visited ten times is looked
up once and new meals reuse it. Uses OpenStreetMap's Nominatim, one request a
second as its policy asks. A venue match is kept only if it lies within 40 km
of the city; otherwise the meal sits on the city ("precise": false). Existing
entries are never redone, so hand fixes stick.
"""
import json
import math
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MEALS = ROOT / 'src/data/meals.json'
OUT = ROOT / 'src/data/places.json'
UA = 'ObamaEatsBot/0.2 (meal map geocoding; python urllib)'
_last = 0.0
_cache: dict[str, list] = {}


def search(q: str) -> list:
    global _last
    if q in _cache:
        return _cache[q]
    wait = 1.1 - (time.time() - _last)
    if wait > 0:
        time.sleep(wait)
    url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode({'q': q, 'format': 'jsonv2', 'limit': 3})
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en'})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                res = json.load(r)
            break
        except Exception:
            time.sleep(5 * (attempt + 1))
    else:
        res = []
    _last = time.time()
    _cache[q] = res
    return res


def km(a, b) -> float:
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def plain_venue(v: str) -> str:
    v = re.sub(r'\([^)]*\)', '', v)
    v = re.sub(r'^(The )', '', v)
    return v.split(',')[0].strip()


def main() -> None:
    meals = json.loads(MEALS.read_text())
    places = json.loads(OUT.read_text()) if OUT.exists() else {}
    todo = {}
    for m in meals:
        key = f"{m['venue']}|{m['city']}|{m['region']}|{m['country']}"
        if key not in places:
            todo[key] = m
    print(f'{len(todo)} places to look up')
    for i, (key, m) in enumerate(todo.items(), 1):
        area = ', '.join(x for x in (m['city'], m['region'] if m['country'] == 'United States' else '', m['country']) if x)
        city = search(area) or search(m['country'])
        if not city:
            print('NO CITY', key)
            continue
        c = (float(city[0]['lat']), float(city[0]['lon']))
        spot, precise = c, False
        for hit in search(f"{plain_venue(m['venue'])}, {area}"):
            p = (float(hit['lat']), float(hit['lon']))
            if km(p, c) <= 40:
                spot, precise = p, True
                break
        places[key] = {'lat': round(spot[0], 5), 'lng': round(spot[1], 5), 'precise': precise}
        if i % 20 == 0:
            OUT.write_text(json.dumps(places, indent=1, ensure_ascii=False, sort_keys=True) + '\n')
            print(i, 'done')
    OUT.write_text(json.dumps(places, indent=1, ensure_ascii=False, sort_keys=True) + '\n')
    print('precise', sum(p['precise'] for p in places.values()), 'of', len(places))


if __name__ == '__main__':
    main()
