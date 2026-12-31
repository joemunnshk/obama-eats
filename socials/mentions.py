"""A reviewed venue and city pair plus a current link from its own website."""
import json
import re
import subprocess
import sys
from html.parser import HTMLParser
from urllib.parse import urlsplit

# Reviewed Dec 28, 2026. Never infer an X handle from Instagram or a chef's name.
# (venue,city): (official domain, X, Instagram, phrase to annotate on X)
DIRECTORY = {
    ("Duff's Famous Wings","Buffalo"): ("duffswings.com","Duffs_Wings","duffswings","Duff’s"),
    ("Island Snow Hawaii","Kailua"): ("islandsnow.com","islandsnowhi","islandsnowhawaii","Island Snow"),
    ("The Sink","Boulder"): ("www.thesink.com","sinkburger","thesinkboulder","The Sink"),
    ("Side Street Inn","Honolulu"): ("sidestreetinn.com","sidestreetinn","sidestreetinn","Side Street Inn"),
    ("Franklin Barbecue","Austin"): ("franklinbbq.com",None,"franklinbbq",None),
    ("The Varsity","Atlanta"): ("thevarsity.com",None,"thevarsity1928",None),
    ("Valois","Chicago"): ("valoisrestaurant.com",None,"valoisrestaurant",None),
    ("Le Moulin de Provence, ByWard Market","Ottawa"): ("lemoulindeprovence.com",None,"lemoulindeprovencemarket",None),
    ("Parkville Coffee","Parkville"): ("parkvillecoffee.com",None,"parkville_coffee",None),
    ("The Coupe","Washington"): ("thecoupedc.com",None,"thecoupedc",None),
    ("Charcoal Pit","Wilmington"): ("www.charcoalpit.net",None,"charcoalpit1956",None),
}


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.profiles = set()

    def handle_starttag(self, tag, attrs):
        href = dict(attrs).get('href')
        if tag != 'a' or not href:
            return
        try:
            url = urlsplit(href)
            domain = (url.hostname or '').removeprefix('www.')
        except ValueError:
            return
        if url.scheme == 'https' and domain in ('twitter.com','x.com','instagram.com'):
            self.profiles.add(('instagram' if domain=='instagram.com' else 'x',url.path.strip('/').lower()))


def website(domain):
    return subprocess.check_output(['/usr/bin/curl','-q','--fail','--silent','--max-time','10',
                                    '--max-filesize','4000000','https://'+domain+'/'],timeout=13).decode(errors='replace')


def draft(meal, copy, platform, fetch=website):
    from daily import x_length
    text = copy[platform]
    entry = DIRECTORY.get((meal['venue'],meal['city']))
    if not entry or platform not in ('instagram','x','extra') or re.search(r'@\w',text):
        return text
    domain,x,ig,phrase = entry
    handle = ig if platform=='instagram' else x
    if not handle:
        return text
    links = Links()
    try:
        links.feed(fetch(domain))
    except (OSError,subprocess.SubprocessError,ValueError):
        return text
    if ('x' if platform=='extra' else platform,handle.lower()) not in links.profiles:
        return text
    if platform=='extra':
        platform='x'
    if platform=='instagram':
        phrase = meal['venue']+' · '+meal['city']
    tagged = text.replace(phrase,phrase+' (@'+handle+')',1)
    if platform=='instagram':
        return tagged if len(tagged)<=2200 else text
    if x_length(tagged,copy['destination'])>280:
        tagged = text.replace(phrase,'@'+handle,1)
    return tagged if x_length(tagged,copy['destination'])<=280 else text


if __name__=='__main__':
    from pathlib import Path
    folder=Path(sys.argv[1])
    meal=json.loads((folder/'brief.json').read_text())['meal']
    copy=json.loads((folder/'copy.json').read_text())
    slot=sys.argv[2]
    if slot=='extra':
        matches=[(v,c) for (v,c),(_,x,_,phrase) in DIRECTORY.items()
                 if x and phrase in copy[slot] and c in copy[slot]]
        if len(matches)!=1:
            print(copy[slot],end='')
            sys.exit()
        meal=dict(zip(('venue','city'),matches[0]))
    print(draft(meal,copy,slot),end='')
