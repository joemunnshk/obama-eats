"""Merge researched meal files into src/data/meals.json.

Checks every entry, skips duplicates (same date and venue, ignoring case and
accents) and anything outside the presidency, and reports what it left out.

    python3 -I scripts/merge_meals.py path/to/a.json path/to/b.json
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MEALS = ROOT / 'src/data/meals.json'
KEYS = {'date', 'meal', 'venue', 'venueType', 'city', 'region', 'country', 'ordered',
        'with', 'note', 'sources', 'image', 'dateConfidence'}
MEAL_TYPES = {'breakfast', 'lunch', 'dinner', 'snack'}
VENUE_TYPES = {'restaurant', 'official', 'state dinner', 'bar', 'food stand', 'private home', 'other'}


def norm(s: str) -> str:
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()
    s = re.sub(r"\b(the|restaurant)\b", ' ', s)
    return re.sub(r'[^a-z0-9]+', '', s)


def problems(m: dict) -> list[str]:
    out = []
    if set(m) - {'image'} != KEYS - {'image'}:
        out.append(f'fields {sorted(set(m) ^ KEYS)}')
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', m.get('date', '')):
        out.append('bad date')
    elif not '2009-01-20' <= m['date'] <= '2017-01-20':
        out.append('outside the presidency')
    if m.get('meal') not in MEAL_TYPES:
        out.append(f"meal {m.get('meal')}")
    if m.get('venueType') not in VENUE_TYPES:
        out.append(f"venueType {m.get('venueType')}")
    if not m.get('sources') or not all(s.get('url', '').startswith('http') for s in m['sources']):
        out.append('no source')
    if '—' in json.dumps(m, ensure_ascii=False):
        out.append('em dash')
    return out


def main() -> None:
    meals = json.loads(MEALS.read_text())
    seen = {(m['date'], norm(m['venue'])) for m in meals}
    added = 0
    for path in sys.argv[1:]:
        for m in json.loads(Path(path).read_text()):
            m.setdefault('image', None)
            label = f"{m.get('date')} {m.get('venue')}"
            bad = problems(m)
            if bad:
                print(f'SKIP {label}: {", ".join(bad)}')
                continue
            key = (m['date'], norm(m['venue']))
            if key in seen:
                print(f'DUPLICATE {label}')
                continue
            seen.add(key)
            meals.append(m)
            added += 1
    meals.sort(key=lambda m: (m['date'], ['breakfast', 'lunch', 'snack', 'dinner'].index(m['meal'])))
    MEALS.write_text(json.dumps(meals, ensure_ascii=False, indent=1) + '\n')
    print(f'{added} added, {len(meals)} meals in all')


if __name__ == '__main__':
    main()
