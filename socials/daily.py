"""Prepare and validate one archive feature per Hong Kong calendar day."""
import argparse, collections, datetime, fcntl, hashlib, json, re, subprocess, tempfile, unicodedata
from pathlib import Path
from zoneinfo import ZoneInfo
from render import render, branding

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
QUEUE = HERE / 'queue'
SITE = 'https://obamaeats.com'
LICENSE = 'https://creativecommons.org/licenses/by/2.0/'


def entries():
    counts = collections.Counter()
    meals = json.loads((ROOT / 'src/data/meals.json').read_text())
    for m in sorted(meals, key=lambda m: (m['date'], ['breakfast','lunch','dinner','snack'].index(m['meal']))):
        name = re.sub('[\u0300-\u036f]', '', unicodedata.normalize('NFD', m['venue']))
        base = m['date'] + '-' + re.sub('[^a-z0-9]+', '-', name.lower()).strip('-')
        n = counts[base]
        counts[base] += 1
        key = base + ('-' + m['meal'] if n else '') + (f'-{n+1}' if n > 1 else '')
        im = m['image'] or {}
        credit = im.get('credit', '')
        if (m['dateConfidence'] == 'exact' and not m.get('likely') and m['ordered']
                and m['sources'] and all(s['url'].startswith(('https://','http://')) for s in m['sources'])
                and not im.get('standIn') and im.get('shows') in ('visit','meal','venue',None)
                and ('public domain' in credit.lower() or ('CC BY 2.0' in credit and im.get('page')))
                and im.get('local') and (ROOT / 'public' / im['local']).is_file()):
            yield key, m


def choose(day, records):
    history = [json.loads(f.read_text()) for f in sorted(QUEUE.glob('????-??-??/brief.json'))]
    used = {entry['id'] for entry in history}
    venues = {e['meal']['venue'] for e in history[-7:]}
    dishes = {e['meal']['ordered'] for e in history[-30:]}
    photos = {e['meal']['image']['local'] for e in history[-30:]}
    def rank(pair):
        key, m = pair
        spot = m['venueType'] in ('restaurant','bar','food stand')
        abroad = m['country'] != 'United States' or 'state dinner' in m['venue'].lower()
        return (m['date'][5:] == day[5:], m['image']['local'] not in photos,
                m['venue'] not in venues, m['ordered'] not in dishes,
                not m['ordered'].startswith('Usually'), [spot, abroad, True][datetime.date.fromisoformat(day).weekday()%3],
                m['image'].get('shows') == 'meal', hashlib.sha256((day+key).encode()).hexdigest())
    candidates = [(k,m) for k,m in records.items() if k not in used]
    if not candidates:
        raise ValueError('All eligible meals have been used')
    return max(candidates, key=rank)[0]


def compose(day, key, m):
    im = m['image']
    date = datetime.date.fromisoformat(m['date']).strftime('%B %-d, %Y')
    url = f'{SITE}/meal/{key}/'
    label = 'On this day' if day[5:] == m['date'][5:] else 'From the archive'
    photo = im.get('caption') or {'venue':'Venue photo, separate from the visit.', 'visit':'Photo from the visit.',
                                  'meal':'Photo of the meal.'}.get(im.get('shows'), 'Archive photograph.')
    credit = im['credit']
    attribution = f"{photo}\nPhoto by {credit}\n{im.get('page') or im['url']}"
    if 'CC BY 2.0' in credit:
        attribution += '\nCropped for layout. ' + LICENSE
    headline = f"{m['meal'].capitalize()} at {m['venue']}"
    intro = f"{date} · {m['city']}\n{headline}"
    detail = m['ordered']
    note = m['note'] or 'The archive links to the original reporting for this meal.'
    body = f"{intro}\n\n{detail}\n\n{note}"
    caption = f"{body}\n\n{attribution}\n\n{url}"
    x = f"{intro}\n\n{detail}\n\n{url}"
    if len(x.encode()) - len(url) + 23 > 280:
        x = f"{intro}\n\n{url}"
    if len(x.encode()) - len(url) + 23 > 280 or len(caption)>2200:
        raise ValueError('Caption needs review')
    title = f"{headline} | {date}"
    if len(title)>100:
        title = f"Obama Eats in {m['city']} | {date}"
    return dict(label=label, date=date, url=url, photo=photo, x=x,
                instagram=caption, youtube=dict(title=title,description=caption),
                reddit=dict(title=title, body=f"I run Obama Eats, an independent archive.\n\n{body}\n\nSource: {m['sources'][0]['url']}\nArchive: {url}"))


def write(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False)+'\n')


def hashes(folder):
    return {name: hashlib.sha256((folder/name).read_bytes()).hexdigest()
            for name in ['brief.json','copy.json','x.png','short.mp4',*[f'ig-{i}.png' for i in range(1,5)]]}


def verify(folder, day, records):
    brief = json.loads((folder/'brief.json').read_text())
    key = brief['id']
    if brief != dict(day=day,id=key,meal=records[key]) or json.loads((folder/'copy.json').read_text()) != compose(day,key,records[key]):
        raise ValueError('Archive or copy mismatch')
    if json.loads((folder/'fact-check.json').read_text()) != hashes(folder):
        raise ValueError('Bundle changed since rendering')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('day', nargs='?', default=datetime.datetime.now(ZoneInfo('Asia/Hong_Kong')).date().isoformat())
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    day = datetime.date.fromisoformat(args.day).isoformat()
    QUEUE.mkdir(exist_ok=True)
    with (QUEUE/'.lock').open('w') as lock:
        if not args.check:
            fcntl.flock(lock, fcntl.LOCK_EX)
        records = dict(entries())
        folder = QUEUE/day
        if not args.check and not folder.exists():
            key = choose(day, records)
            m = records[key]
            copy = compose(day,key,m)
            with tempfile.TemporaryDirectory(dir=QUEUE) as tmp:
                stage = Path(tmp)
                write(stage/'brief.json',dict(day=day,id=key,meal=m))
                write(stage/'copy.json',copy)
                render(stage,m,copy)
                write(stage/'fact-check.json',hashes(stage))
                verify(stage,day,records)
                stage.rename(folder)
        verify(folder,day,records)
        print(folder, 'verified against', len(records), 'eligible records', flush=True)
        if not args.check:
            branding(HERE)
            subprocess.run(['node',HERE/'publish.mjs',folder],check=True)


if __name__ == '__main__':
    main()
