"""Keep seven full US dates ready, and check the actual Buffer queue daily."""
import datetime as dt
import json
import subprocess
import sys
import traceback
from pathlib import Path
from zoneinfo import ZoneInfo

HERE = Path(__file__).resolve().parent
QUEUE = HERE/'queue'
EAST = ZoneInfo('America/New_York')


def notify(problems, now):
    QUEUE.mkdir(exist_ok=True)
    state = QUEUE/'health.json'
    previous = json.loads(state.read_text()) if state.exists() else {}
    state.write_text(json.dumps(dict(checked=now.isoformat(), problems=problems)))
    if problems and problems != previous.get('problems'):
        message = problems[0] + (' (+%d more)' % (len(problems)-1) if len(problems)>1 else '')
        script = ('on run argv\n display notification (item 1 of argv) with title '
                  '"Obama Eats needs attention" sound name "Glass"\nend run')
        subprocess.run(['/usr/bin/osascript','-e',script,message],check=True)


def review(expected, posts, now):
    actual = {p['id']:p for p in posts if p}
    for id,(name,channel,when) in expected.items():
        post = actual.get(id)
        if not post or post['channelId'] != channel:
            yield name+' missing from Buffer'
        elif post['status'] == 'error':
            yield name+' failed in Buffer'
        elif post['status'] != 'sent':
            if not post['dueAt'] or dt.datetime.fromisoformat(post['dueAt'].replace('Z','+00:00')) != when:
                yield name+' has a different time in Buffer'
            elif post['status']=='draft' and now >= when:
                yield name+' expired without approval'
            elif now > when+dt.timedelta(minutes=30):
                yield name+' has not been sent'


def roll(now):
    import daily
    config = json.loads((HERE/'config.json').read_text())
    records = dict(daily.entries())
    expected, issues = {}, []
    native_path = QUEUE/'native-x.json'
    native = json.loads(native_path.read_text()) if native_path.exists() else {}
    refill = config.get('refillX') is True and config['mode']=='buffer-draft'
    candidates = []
    # Two reserve days cover weekends and the three native X backups at launch.
    for offset in range(-1,10 if refill else 8):
        day = (now.astimezone(EAST).date()+dt.timedelta(days=offset)).isoformat()
        folder = QUEUE/day
        if offset < 0 and not folder.exists():
            continue
        try:
            if offset >= 0:
                if not folder.exists():
                    subprocess.run([sys.executable,HERE/'daily.py',day,'--prepare'],check=True,timeout=300)
                daily.verify(folder,day,records)
            if config['mode']=='dry-run':
                continue
            slots = ['x']
            if json.loads((folder/'copy.json').read_text()).get('extra'):
                slots.append('extra')
            slots += [s for s in ('instagram','youtube') if config[s+'Enabled']]
            if offset >= 0 and any(not (folder/(slot+'.json')).exists() for slot in slots):
                subprocess.run(['node',HERE/'publish.mjs',folder],check=True,timeout=180)
            for slot in slots:
                receipt = json.loads((folder/(slot+'.json')).read_text())
                when = daily.times(day)['extra' if slot=='extra' else 'meal']
                # A native X schedule leaves an inert copy in Buffer.
                if slot in ('extra','x') and native.get(receipt['post']['id']) == when:
                    continue
                if refill and receipt.get('refill') and slot in ('extra','x') and offset>=0:
                    candidates.append(dict(day=day,slot=slot,when=when,id=receipt['post']['id']))
                expected[receipt['post']['id']] = (day+' '+slot, config['channels']['x' if slot=='extra' else slot],
                                                 dt.datetime.fromisoformat(when.replace('Z','+00:00')))
        except Exception as exc:
            traceback.print_exc()
            issues.append(day+' preparation or Buffer submission failed ('+type(exc).__name__+')')
    if candidates:
        try:
            raw = subprocess.check_output(['node',HERE/'refill.mjs'],input=json.dumps(candidates),text=True,timeout=360)
            issues.extend(json.loads(raw))
        except Exception:
            traceback.print_exc()
            issues.append('Could not refill Buffer. Will recheck live slots at the next daily check.')
    if expected:
        try:
            raw = subprocess.check_output(['node',HERE/'audit.mjs'],input=json.dumps(list(expected)),text=True,timeout=90)
            issues.extend(review(expected,json.loads(raw),now))
        except Exception:
            traceback.print_exc()
            issues.append('Could not verify Buffer delivery')
    return issues


if __name__ == '__main__':
    now = dt.datetime.now(EAST)
    try:
        issues = roll(now)
    except Exception:
        traceback.print_exc()
        issues = ['Queue check failed. See com.obamaeats.daily.log']
    notify(issues,now)
    print(now, issues or 'Seven days ready. Buffer checked.',flush=True)
    sys.exit(int(bool(issues)))
