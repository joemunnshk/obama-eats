"""Prepare and validate one archive feature per Hong Kong calendar day."""
import argparse, collections, datetime, fcntl, hashlib, json, re, subprocess, tempfile, unicodedata
from pathlib import Path
from zoneinfo import ZoneInfo
from occasions import occasion, SPORTS, MIDWEEK, WEEKEND
from render import render, TAGLINE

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
            if key == '2010-01-01-island-snow-hawaii' and credit.startswith('From an earlier visit, 27 Dec 2010. '):
                # The shared photo predates the 2011 visit, but follows this one.
                im['caption'] = 'Photo from a later visit, Dec 27, 2010.'
                im['credit'] = credit.split('. ', 1)[1]
            yield key, m


def choose(day, records):
    history = [json.loads(f.read_text()) for f in sorted(QUEUE.glob('????-??-??/brief.json'))]
    event = SPORTS.get(day)
    if isinstance(event, str) and event in records:
        return event
    if day.endswith('-05-23') and '2016-05-23-bun-cha-huong-lien' in records:
        return '2016-05-23-bun-cha-huong-lien'
    last = {e['id']: i for i,e in enumerate(history)}
    today = datetime.date.fromisoformat(day)
    upcoming = {(today + datetime.timedelta(days=i)).isoformat()[5:] for i in range(1, 8)}
    def rank(key):
        # Reserve next week's anniversaries so we don't run the story twice.
        month_day = records[key]['date'][5:]
        return (month_day != day[5:], month_day in upcoming, last.get(key, -1), list(STORIES).index(key))
    if not records:
        raise ValueError('No open restaurants with reviewed stories')
    return min(records, key=rank)


def x_length(text, url):
    # Conservative for this curated set. A URL takes 23 characters on X.
    return 23 + sum(1 if ord(c) <= 0x10ff or 0x2000 <= ord(c) <= 0x200d
                    or 0x2010 <= ord(c) <= 0x201f else 2 for c in text.removesuffix(url))


# Each extra post has its own destination and receipt. Week starts Monday.
EPOCH = datetime.date(2026, 12, 28)
INVITES = [
    ('Look up your birthday.', '/'),
    ('Find a restaurant near you.', '/near/'),
    ('See the story behind this meal.', None),
    ('How many have you tried?', '/been/'),
    ('Plan a food tour.', '/guides/'),
    ('Guess the next order.', '/play/'),
    ('Explore the map.', '/map/'),
    ('Follow for a meal a day.', None),
]
CITIES = [
    ('Chicago', 'chicago', ['Valois', 'Piccolo Sogno', 'RPM Steak']),
    ('Honolulu', 'honolulu', ['Side Street Inn', 'MW Restaurant', "Mahina and Sun's"]),
    ('New York', 'new-york', ['Red Rooster Harlem', 'Estela', 'Cosme']),
    ('Washington', 'washington-dc', ['Blue Duck Tavern', '1789 Restaurant', 'Thomas Sweet']),
    ('Bar Harbor', 'bar-harbor', ["Stewman's Downtown", 'Havana', 'Mount Desert Island Ice Cream']),
    ('Edgartown', 'edgartown', ['Atria', 'Alchemy', "Chesca's"]),
]
FEATURES = [
    ('Obama went back to some places at least four times. Which would you make your regular?', '/collection/regulars/'),
    ('One burger with Joe Biden. Another with the Russian president. I put the burger stops on one map.', '/collection/burgers/'),
    ('I pulled together the dinners Barack and Michelle shared during his presidency, from date nights to state dinners.', '/collection/michelle/'),
    ('Who gets invited to dinner with a president? Here are the meals Obama shared with other world leaders.', '/collection/world-leaders/'),
    ('Same shave ice stand, five years apart. On New Year’s Day in 2010 Obama chose lemon-lime, cherry and passion-guava. In 2015 only cherry made the cut again. He added melon and lilikoi.', '/collection/returns/'),
]
QUESTIONS = [
    ('One photo. Six dishes. You get three guesses. What did Obama order?', '/play/'),
    ('What did Obama eat on your birthday? Pick a month and a day. If the record has a gap, we’ll show the closest meal we found.', '/'),
    ('I made a checklist of the places Obama ate that you can still visit. How many can you tick off?', '/been/'),
    ('Is there a presidential lunch spot within walking distance of you? Try the nearby search.', '/near/'),
]


def extra_post(date):
    week = (date - EPOCH).days // 7
    feature = occasion(date)
    if feature or date.weekday() in (2,6):
        series = MIDWEEK if date.weekday() == 2 else WEEKEND
        text, slug = feature or series[week % len(series)]
        path = '/' + slug + ('/' if slug else '')
    elif date.weekday() == 1:
        meals = json.loads((ROOT / 'src/data/meals.json').read_text())
        available = {(m['city'], m['venue']) for m in meals if m.get('stillOpen') is True}
        for offset in range(len(CITIES)):
            city, slug, stops = CITIES[(week + offset) % len(CITIES)]
            if all((city, stop) in available for stop in stops):
                text = f"Three places Obama ate in {city} that you can still visit.\n\n" + '\n'.join(stops)
                path = f'/city/{slug}/'
                text += '\n\nWhich would you try first? Here’s the city guide.'
                break
        else:
            text, path = 'Where would you start an Obama food tour?', '/guides/'
    elif date.weekday() in (3, 5):
        series = FEATURES if date.weekday() == 3 else QUESTIONS
        text, path = series[week % len(series)]
    else:
        return None
    url = SITE + path
    post = f"{text}\n\n{TAGLINE}\n{url}"
    if x_length(post, url) > 280:
        raise ValueError('Extra X caption too long')
    return post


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
    date_key = datetime.date.fromisoformat(day)
    variant = (date_key - EPOCH).days % 5
    short = story['short_hook']
    if SPORTS.get(day) == key:
        short = hook = 'Super Bowl Sunday. Here’s how Obama ordered wings at Duff’s.'
        title = 'Game day wings, Obama style'
    elif variant in (1, 3):
        short = f"{m['city']} · {date}\n{story['short_hook']}"
        hook = f"{m['city']}, {date}. {hook}"
    if not foods or any(not re.fullmatch(r'[\U0001F300-\U0001FAFF\u2600-\u27ff]\ufe0f? .+',line) for line in foods):
        raise ValueError('Each food line needs a matching emoji')
    order = 'The order was:\n' + '\n'.join(foods)
    payoff = order + '\n\n' + end
    headline = f"{m['venue']} · {m['city']} · {date}"
    anniversary = day[5:] == m['date'][5:]
    if anniversary:
        label = 'On this day in ' + m['date'][:4]
        hook = label + '\n\n' + hook
    body = f"{hook}\n\n{payoff}\n\n{headline}"
    invite, path = INVITES[(date_key - EPOCH).days % len(INVITES)]
    if '?' in end:
        invite, path = 'See the story behind this meal.', None
    elif variant == 2:
        invite, path = 'Would you order the same?', None
    elif variant == 4:
        invite, path = 'Who would you take?', None
    destination = SITE + path if path else url
    caption = f"{body}\n\n{TAGLINE} {invite}\n{destination}\n\n{attribution}"
    pitch = f"{TAGLINE} {invite}"
    short_end = story.get('short_end', end)
    x = f"{short}\n\n{order}\n\n{short_end}\n\n{pitch}\n{destination}"
    if anniversary:
        x = label + '\n\n' + x
    if x_length(x,destination) > 280:
        x = (label+'\n\n' if anniversary else '') + f"{story['short_hook']}\n\n{order}\n\n{story.get('short_end',end)}\n\n{pitch}\n{destination}"
    if x_length(x,destination) > 280 or len(caption)>2200:
        raise ValueError(f'Caption needs review for {key} ({x_length(x,destination)})')
    video_title = f"{title} | {m['city']} · {date}"
    if len(video_title)>100:
        video_title = f"Obama Eats in {m['city']} | {date}"
    return dict(**({'edition':day} if date_key != EPOCH else {}), invite=invite, destination=destination, extra=extra_post(date_key), label=label, hook=hook, payoff=payoff, title=title, foods=foods, end=end, date=date, url=url, photo=photo, x=x,
                instagram=caption, youtube=dict(title=video_title,description=caption),
                reddit=dict(title=video_title, body=f"I run Obama Eats, an independent restaurant archive. {TAGLINE}\n\n{body}\n\nSource: {m['sources'][0]['url']}\n{invite} {destination}"))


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


def times(day):
    date = datetime.date.fromisoformat(day)
    zone = ZoneInfo('America/New_York')
    return {slot:datetime.datetime.combine(date,datetime.time(hour),zone).astimezone(
        datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
        for slot,hour in [('meal',13),('extra',19)]}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('day', nargs='?', default=datetime.datetime.now(ZoneInfo('America/New_York')).date().isoformat())
    parser.add_argument('--prepare',action='store_true')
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
        if args.check:
            print(json.dumps(times(day)))
            return
        print(folder, 'verified against', len(records), 'eligible records', flush=True)
        if not args.prepare:
            subprocess.run(['node',HERE/'publish.mjs',folder],check=True)


if __name__ == '__main__':
    main()
