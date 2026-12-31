"""Prepare and validate one archive feature per Hong Kong calendar day."""
import argparse, collections, datetime, fcntl, hashlib, json, re, subprocess, tempfile, unicodedata
from pathlib import Path
from zoneinfo import ZoneInfo
from occasions import occasion, SPORTS, MIDWEEK, WEEKEND
from mentions import DIRECTORY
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
    recent = {e['id'] for e in history if 0 <= (today-datetime.date.fromisoformat(e['day'])).days < 14}
    def rank(key):
        # Reserve next week's anniversaries so we don't run the story twice.
        month_day = records[key]['date'][5:]
        m = records[key]
        handle = DIRECTORY.get((m['venue'],m['city']), (None,None))[1]
        # Spread tag opportunities across the week and protect the rest of the rotation.
        priority = today >= datetime.date(2027,1,9) and today.weekday() in (1,5) and bool(handle)
        return (month_day != day[5:], month_day in upcoming, key in recent,
                not priority, last.get(key, -1), list(STORIES).index(key))
    if not records:
        raise ValueError('No open restaurants with reviewed stories')
    return min(records, key=rank)


def x_length(text, url):
    # Conservative for this curated set. A URL takes 23 characters on X.
    return (23 if url and text.endswith(url) else 0) + sum(1 if ord(c) <= 0x10ff or 0x2000 <= ord(c) <= 0x200d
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
    ('Once could be a photo op. Four visits and I’m calling you a regular.\n\nObama went to the same shave ice shop in Hawaii on all eight Christmas breaks of his presidency.\n\nHere’s who else made the cut.', '/collection/regulars/'),
    ('Obama took Joe Biden to Ray’s Hell Burger. Then he took the president of Russia to the same place.\n\nAt what point does a burger joint become a diplomatic venue?', '/collection/burgers/'),
    ('One year Barack and Michelle went to Vermilion for Valentine’s Day. The next year they went to minibar.\n\nI’ve accidentally built a date night guide to Washington.', '/collection/michelle/'),
    ('In Bavaria, Obama had a wheat beer with Angela Merkel.\n\nThe detail I left out is that it was breakfast.', '/collection/world-leaders/'),
    ('Same shave ice stand, five years apart. On New Year’s Day in 2010 Obama chose lemon-lime, cherry and passion-guava. In 2015 only cherry made the cut again. He added melon and lilikoi.', '/collection/returns/'),
]
QUESTIONS = [
    ('How good are you at guessing what a man had for lunch 14 years ago?\n\nI made a game for the three people who just thought “pretty good, actually.”\n\nOne photo. Six dishes. Three guesses.', '/play/'),
    ('What did Obama eat on your birthday? Pick a month and a day. If the record has a gap, we’ll show the closest meal we found.', '/'),
    ('I made a checklist of the places Obama ate that you can still visit. How many can you tick off?', '/been/'),
    ('Is there a presidential lunch spot within walking distance of you? Try the nearby search.', '/near/'),
]


LOCAL_QUESTIONS = [
    'First meal of the year. You can bring back one restaurant that’s closed for good. Which one are you picking, and what’s the order?',
    'Obama ordered a large pizza at The Sink in Boulder. The archive has the size but I’m missing the toppings. Anyone who was there remember what went on it?',
    "Obama once had a wheat beer with Angela Merkel at breakfast in Bavaria. What’s the most surprising thing you’ve been served for breakfast on a trip?",
    'A place you’d take the president and a place you’d take your oldest friend. Same restaurant?',
    'Obama went half regular, half extra spicy at Duff’s near Buffalo. Buffalo locals, what would you order for a first visit?',
    'Bourdain picked plastic stools and bún chả for dinner with Obama in Hanoi. What’s the best meal you’ve ever had sitting on a plastic stool?',
    'The Snowbama at Island Snow in Kailua combines cherry, lemon-lime and passion-guava. You can swap out one flavour. Which one goes?',
    'What’s the one restaurant in your hometown you’d take a visitor to straight from the airport?',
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
                text = f"One day in {city}. Three places Obama ate.\n\n" + '\n'.join(stops)
                text += '\n\nLocals, which one would you go back to on your own dime?'
                if slug == 'chicago':
                    text = ('You can eat like Obama in Chicago without guessing what to order.\n\n'
                            'Breakfast at Valois\n🍳 Eggs, bacon, hash browns, wheat toast and hot tea\n\n'
                            'Dinner at RPM Steak\n🥩 Kansas City strip and a baked potato\n🍸 Grey Goose martini\n\n'
                            'Lunch is up to you.')
                path = f'/city/{slug}/'
                break
        else:
            text, path = 'Where would you start an Obama food tour?', '/guides/'
    elif date.weekday() in (3, 5):
        series = FEATURES if date.weekday() == 3 else QUESTIONS
        text, path = series[week % len(series)]
    elif date >= datetime.date(2027,1,1):
        index = (date - datetime.date(2027,1,1)).days // 7 * 2 + (date.weekday()==0)
        return LOCAL_QUESTIONS[index % len(LOCAL_QUESTIONS)]
    else:
        return None
    url = SITE + path
    post = text if not path else f"{text}\n\n{url}"
    if x_length(post, url if path else '') > 280:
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
    if SPORTS.get(day) == key:
        hook = 'Super Bowl Sunday. Here’s how Obama ordered wings at Duff’s.'
        title = 'Game day wings, Obama style'
    elif variant in (1, 3):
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
    # X gets a complete story. Save links for posts that need a map, game or source.
    x = story['tweet']
    if SPORTS.get(day) == key:
        x = 'Super Bowl Sunday. ' + x
    elif (date_key - EPOCH).days // 14 % 2 and not anniversary:
        x = story['alternate']
    if anniversary:
        x = label + '\n\n' + x
    if x_length(x,'') > 280 or len(caption)>2200:
        raise ValueError(f'Caption needs review for {key} ({x_length(x,"")})')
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
