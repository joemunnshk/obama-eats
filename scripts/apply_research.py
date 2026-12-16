"""Fill gaps in meals.json from research files keyed "YYYY-MM-DD|Venue".

    python3 -I scripts/apply_research.py photos  FILE.json   # key -> image
    python3 -I scripts/apply_research.py ordered FILE.json   # key -> {ordered, source, noteAdd}

Only empty fields are filled, so running a file twice changes nothing.
Keys that match no meal are printed and skipped.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MEALS = ROOT / 'src/data/meals.json'


def clean(s: str) -> str:
    return s.replace('—', ', ').replace('–', '-').strip()


def main() -> None:
    kind, path = sys.argv[1], Path(sys.argv[2])
    found = json.loads(path.read_text())
    meals = json.loads(MEALS.read_text())
    by_key = {f"{m['date']}|{m['venue']}": m for m in meals}
    done = 0
    for key, val in found.items():
        m = by_key.get(key)
        if m is None:
            print('NO MATCH', key)
            continue
        if kind == 'photos':
            if m.get('image') or not val or not val.get('url'):
                continue
            m['image'] = {k: val[k] for k in ('url', 'page', 'credit', 'shows') if val.get(k)}
            done += 1
        elif kind == 'ordered':
            if m.get('ordered') or not val or not val.get('ordered'):
                continue
            m['ordered'] = clean(val['ordered'])
            src = val.get('source')
            if src and src.get('url') and src['url'] not in {s['url'] for s in m['sources']}:
                m['sources'].append({'title': clean(src.get('title', '')), 'url': src['url']})
            add = clean(val.get('noteAdd') or '')
            if add and add not in m['note']:
                m['note'] = (m['note'].rstrip() + ' ' + add).strip()
            done += 1
        else:
            sys.exit(f'unknown kind {kind}')
    MEALS.write_text(json.dumps(meals, indent=1, ensure_ascii=False) + '\n')
    print(f'{kind}: filled {done}')


if __name__ == '__main__':
    main()
