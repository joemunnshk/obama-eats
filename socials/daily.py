"""Prepare and validate one archive feature per Hong Kong calendar day."""
import argparse, collections, datetime, fcntl, hashlib, json, re, subprocess, tempfile, unicodedata
from pathlib import Path
from zoneinfo import ZoneInfo
from render import render, branding

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
QUEUE = HERE / 'queue'
STORIES = json.loads((HERE / 'stories.json').read_text())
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
        if (key in STORIES and m.get('stillOpen') is True
                and m['venueType'] in ('restaurant','food stand','bar')
                and m['dateConfidence'] == 'exact' and not m.get('likely') and m['ordered']
                and m['sources'] and all(s['url'].startswith(('https://','http://')) for s in m['sources'])
                and not im.get('standIn') and im.get('shows') in ('visit','meal','venue',None)
                and ('public domain' in credit.lower() or ('CC BY 2.0' in credit and im.get('page')))
                and im.get('local') and (ROOT / 'public' / im['local']).is_file()):
            yield key, m


def choose(day, records):
    history = [json.loads(f.read_text()) for f in sorted(QUEUE.glob('????-??-??/brief.json'))]
    last = {e['id']: i for i,e in enumerate(history)}
    def rank(key):
        # Complete the rotation before repeating. Prefer anniversaries among new picks.
        return (last.get(key, -1), records[key]['date'][5:] != day[5:], list(STORIES).index(key))
    if not records:
        raise ValueError('No open restaurants with reviewed stories')
    return min(records, key=rank)


def x_length(text, url):
    # Conservative for this curated set. A URL takes 23 characters on X.
    return 23 + sum(1 if ord(c) <= 0x10ff or 0x2000 <= ord(c) <= 0x200d
                    or 0x2010 <= ord(c) <= 0x201f else 2 for c in text.removesuffix(url))


def compose(day, key, m):
    im = m['image']
    date = datetime.date.fromisoformat(m['date']).strftime('%B %-d, %Y')
    url = f'{SITE}/meal/{key}/'
    label = 'Obama Eats'
    photo = im.get('caption') or {'venue':'Venue photo, separate from the visit.', 'visit':'Photo from the visit.',
                                  'meal':'Photo of the meal.'}.get(im.get('shows'), 'Archive photograph.')
    credit = im['credit']
    attribution = f"{photo}\nPhoto by {credit}\n{im.get('page') or im['url']}"
    if 'CC BY 2.0' in credit:
        attribution += '\nCropped for layout. ' + LICENSE
    story = STORIES[key]
    hook, foods, end, title = (story[k] for k in ('hook','foods','end','title'))
    if not foods or any(not re.fullmatch(r'[\U0001F300-\U0001FAFF\u2600-\u27ff]\ufe0f? .+',line) for line in foods):
        raise ValueError('Each food line needs a matching emoji')
    order = 'The order was:\n' + '\n'.join(foods)
    payoff = order + '\n\n' + end
    headline = f"{m['venue']} · {m['city']} · {date}"
    body = f"{hook}\n\n{payoff}\n\n{headline}"
    intro = "Obama Eats maps where Barack Obama ate as president and records what he ordered."
    invite = "Follow for one restaurant a day. Get directions and read the original reporting below."
    caption = f"{body}\n\n{intro} {invite}\n{url}\n\n{attribution}"
    pitch = "Obama Eats maps where he ate as president. Tap for directions. Follow for a spot a day."
    short_end = story.get('short_end', end)
    x = f"{story['short_hook']}\n\n{order}\n\n{short_end}\n\n{pitch}\n{url}"
    if x_length(x,url) > 280 or len(caption)>2200:
        raise ValueError(f'Caption needs review for {key} ({x_length(x,url)})')
    video_title = f"{title} | {m['city']} · {date}"
    if len(video_title)>100:
        video_title = f"Obama Eats in {m['city']} | {date}"
    return dict(label=label, hook=hook, payoff=payoff, title=title, foods=foods, end=end, date=date, url=url, photo=photo, x=x,
                instagram=caption, youtube=dict(title=video_title,description=caption),
                reddit=dict(title=video_title, body=f"I run Obama Eats, an independent guide to where Barack Obama ate as president.\n\n{body}\n\nSource: {m['sources'][0]['url']}\nDirections and the story behind this meal: {url}"))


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
