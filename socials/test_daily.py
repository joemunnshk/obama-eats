import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import daily
import rolling
import mentions
import datetime as dt


class DailyTest(unittest.TestCase):
    def test_archive(self):
        self.assertEqual(set(dict(daily.entries())), set(daily.STORIES))
        for key, meal in daily.entries():
            self.assertIs(meal['stillOpen'], True)
            copy = daily.compose('2026-12-28', key, meal)
            self.assertFalse(meal.get('likely'))
            self.assertFalse(meal['image'].get('standIn'))
            self.assertEqual(meal['dateConfidence'], 'exact')
            self.assertIn(meal['image']['credit'], copy['instagram'])
            self.assertIn(key, copy['url'])
            self.assertLessEqual(daily.x_length(copy['x'], copy['destination']), 280)
            self.assertEqual(copy['x'],daily.STORIES[key]['tweet'])
            self.assertNotIn('https://',copy['x'])
            self.assertNotIn(daily.TAGLINE,copy['x'])
            self.assertNotIn('The order was:',copy['x'])
            for caption in (copy['instagram'], copy['youtube']['description']):
                self.assertIn(daily.TAGLINE, caption)
                self.assertIn(copy['invite'], caption)
                self.assertIn(copy['destination'], caption)
            for caption in (copy['instagram'],copy['reddit']['body'],copy['youtube']['description']):
                self.assertIn('The order was:\n'+'\n'.join(copy['foods'])+'\n\n',caption)
            self.assertLessEqual(len(copy['youtube']['title']),100)

    def test_calendar(self):
        records = dict(daily.entries())
        with tempfile.TemporaryDirectory() as tmp, patch.object(daily,'QUEUE',Path(tmp)):
            ice = records['2010-01-01-island-snow-hawaii']
            self.assertIn('later visit',ice['image']['caption'])
            for key,m in records.items():
                for year in range(2027,2035):
                    day = str(year) + m['date'][4:]
                    selected = daily.choose(day,records)
                    self.assertEqual(records[selected]['date'][5:],day[5:])
                    copy = daily.compose(day,key,m)
                    self.assertIn('On this day in '+m['date'][:4], copy['x'])
                    self.assertLessEqual(daily.x_length(copy['x'],''),280)
            self.assertNotIn('On this day',daily.compose('2027-02-01',key,m)['x'])
            self.assertEqual(daily.choose('2027-01-01',records),'2010-01-01-island-snow-hawaii')
            for week in range(12):
                slots = [daily.extra_post(daily.EPOCH+daily.datetime.timedelta(7*week+i)) for i in range(7)]
                self.assertTrue(all(slots[i] for i in (1,2,3,5,6)))
                self.assertIn(sum(bool(s) for s in slots),[5,6,7])
            self.assertIn('/city/',daily.extra_post(dt.date(2026,12,29)))
            self.assertIn('Super Bowl',daily.compose('2027-02-14',daily.choose('2027-02-14',records),
                           records[daily.choose('2027-02-14',records)])['x'])
            self.assertIn('Valentine',daily.extra_post(dt.date(2027,2,14)))
            self.assertIn('Presidents’ Day',daily.extra_post(dt.date(2027,2,15)))
            self.assertIn('Thanksgiving',daily.extra_post(dt.date(2027,11,25)))
            self.assertIn('Chicken Wing',daily.extra_post(dt.date(2027,7,29)))
            self.assertIn('Ice Cream Day',daily.extra_post(dt.date(2027,7,18)))
            self.assertIn('Beer Day',daily.extra_post(dt.date(2027,8,6)))

    def test_voice(self):
        for key,meal in daily.entries():
            alternate=daily.compose('2027-01-15',key,meal)['x']
            self.assertEqual(daily.STORIES[key]['alternate'],alternate)
            self.assertNotEqual(alternate,daily.STORIES[key]['tweet'])
            self.assertNotIn(daily.TAGLINE,alternate)
            self.assertLessEqual(daily.x_length(alternate,''),280)
        for offset in range(370):
            extra=daily.extra_post(daily.EPOCH+dt.timedelta(days=offset))
            if extra:
                self.assertNotIn(daily.TAGLINE,extra)
                self.assertLessEqual(daily.x_length(extra,extra.splitlines()[-1]),280)

    def test_tag_priority(self):
        records=dict(daily.entries())
        with tempfile.TemporaryDirectory() as tmp, patch.object(daily,'QUEUE',Path(tmp)):
            key=daily.choose('2027-01-09',records)
            self.assertTrue(mentions.DIRECTORY[(records[key]['venue'],records[key]['city'])][1])
            folder=Path(tmp)/'2027-01-09'
            folder.mkdir()
            daily.write(folder/'brief.json',dict(id=key,day=folder.name))
            self.assertNotEqual(daily.choose('2027-01-12',records),key)
        for i in range(365):
            extra=daily.extra_post(dt.date(2027,1,1)+dt.timedelta(i))
            self.assertTrue(extra)
            self.assertLessEqual(daily.x_length(extra,extra.splitlines()[-1] if 'https://' in extra else ''),280)

    def test_chef_suggestion(self):
        meal={'venue':'Other','city':'Elsewhere'}
        def profile(domain):
            self.assertEqual(domain,'www.rickbayless.com')
            return '<a href="https://twitter.com/rick_bayless">'
        for day in [dt.date(2027,1,11),dt.date(2027,5,19)]:
            text=daily.extra_post(day)
            self.assertNotIn('@',text)
            self.assertIn('@rick_bayless',mentions.draft(meal,{'extra':text},'extra',profile))
            self.assertEqual(text,mentions.draft(meal,{'extra':text},'extra',lambda _: ''))
        other='Rick Bayless at a different dinner'
        self.assertEqual(other,mentions.draft(meal,{'extra':other},'extra',profile))

    def test_eastern_slots(self):
        self.assertEqual(daily.times('2027-01-01')['extra'],'2027-01-02T00:00:00.000Z')
        self.assertEqual(daily.times('2027-03-14')['meal'],'2027-03-14T17:00:00.000Z')
        self.assertEqual(daily.times('2027-11-07')['meal'],'2027-11-07T18:00:00.000Z')

    def test_monitor(self):
        now=dt.datetime(2027,1,1,12,tzinfo=rolling.EAST)
        due=now+dt.timedelta(hours=1)
        planned={'1':('New Year','x',due)}
        post=dict(id='1',channelId='x',status='draft',dueAt=due.isoformat())
        self.assertFalse(list(rolling.review(planned,[post],now)))
        self.assertIn('expired',next(rolling.review(planned,[post],due)))
        self.assertIn('different time',next(rolling.review(planned,[dict(post,dueAt=now.isoformat())],now)))
        self.assertIn('failed',next(rolling.review(planned,[dict(post,status='error')],now)))
        self.assertIn('missing',next(rolling.review(planned,[],now)))
        with tempfile.TemporaryDirectory() as tmp, patch.object(rolling,'QUEUE',Path(tmp)), patch.object(rolling.subprocess,'run') as notify:
            rolling.notify(['failed'],now)
            rolling.notify(['failed'],now)
            notify.assert_called_once()
            rolling.notify([],now)
            rolling.notify(['failed'],now)
            self.assertEqual(notify.call_count,2)

    def test_verified_mentions(self):
        key = '2010-01-01-island-snow-hawaii'
        meal = dict(daily.entries())[key]
        copy = daily.compose('2027-01-01',key,meal)
        def linked(domain):
            self.assertEqual(domain,'islandsnow.com')
            return '<a href="https://twitter.com/islandsnowhi"></a>'
        tagged = mentions.draft(meal,copy,'x',linked)
        self.assertIn('@islandsnowhi',tagged)
        self.assertLessEqual(daily.x_length(tagged,copy['destination']),280)
        self.assertEqual(mentions.draft(meal,copy,'instagram',linked),copy['instagram'])
        self.assertEqual(mentions.draft(dict(meal,city='Elsewhere'),copy,'x',linked),copy['x'])
        for link in ['x.com/islandsnowhi2','x.com.evil/islandsnowhi','instagram.com/islandsnowhi']:
            self.assertEqual(mentions.draft(meal,copy,'x',lambda _:f'<a href="https://{link}">'),copy['x'])
        def offline(domain):
            raise OSError()
        self.assertEqual(mentions.draft(meal,copy,'x',offline),copy['x'])

    def test_picker_and_integrity(self):
        day = '2026-12-28'
        records = dict(daily.entries())
        with tempfile.TemporaryDirectory() as tmp, patch.object(daily,'QUEUE',Path(tmp)):
            key = daily.choose(day, records)
            self.assertEqual(key,'2016-05-23-bun-cha-huong-lien')
            meal = records[key]
            folder = Path(tmp)/day
            folder.mkdir()
            daily.write(folder/'brief.json',dict(day=day,id=key,meal=meal))
            self.assertNotEqual(key,daily.choose(day,records))
            copy = daily.compose(day,key,meal)
            self.assertIn('Bourdain',copy['x'])
            self.assertIn('24 Lê Văn Hưu',copy['instagram'])
            self.assertEqual(key,daily.choose(day,{key:meal}))
            daily.write(folder/'copy.json',copy)
            for f in ['x.png','short.mp4',*[f'ig-{i}.png' for i in range(1,5)]]:
                (folder/f).touch()
            daily.write(folder/'fact-check.json',daily.hashes(folder))
            daily.verify(folder,day,records)
            (folder/'short.mp4').write_bytes(b'changed')
            with self.assertRaises(ValueError):
                daily.verify(folder,day,records)
            copy['x'] = 'Unsupported claim'
            daily.write(folder/'copy.json',copy)
            daily.write(folder/'fact-check.json',daily.hashes(folder))
            with self.assertRaises(ValueError):
                daily.verify(folder,day,records)


if __name__ == '__main__':
    unittest.main()
