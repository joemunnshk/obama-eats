import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import daily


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
            for caption in (copy['x'], copy['instagram'], copy['youtube']['description']):
                self.assertIn(daily.TAGLINE, caption)
                self.assertIn('Look up your birthday', caption)
                self.assertIn(copy['destination'], caption)
            for caption in (copy['x'],copy['instagram'],copy['reddit']['body'],copy['youtube']['description']):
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
                    self.assertTrue(copy['x'].endswith(copy['destination']))
            self.assertNotIn('On this day',daily.compose('2027-02-01',key,m)['x'])
            self.assertEqual(daily.choose('2027-01-01',records),'2010-01-01-island-snow-hawaii')
            for week in range(12):
                slots = [daily.extra_post(daily.EPOCH+daily.datetime.timedelta(7*week+i)) for i in range(7)]
                self.assertEqual([i for i,v in enumerate(slots) if v],[1,3,5])
                self.assertIn('/city/',slots[1])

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
