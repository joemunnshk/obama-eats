import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import daily


class DailyTest(unittest.TestCase):
    def test_archive(self):
        for key, meal in daily.entries():
            copy = daily.compose('2026-12-28', key, meal)
            self.assertFalse(meal.get('likely'))
            self.assertFalse(meal['image'].get('standIn'))
            self.assertEqual(meal['dateConfidence'], 'exact')
            self.assertIn(meal['image']['credit'], copy['instagram'])
            self.assertIn(key, copy['x'])
            self.assertLessEqual(len(copy['youtube']['title']),100)

    def test_picker_and_integrity(self):
        day = '2026-12-28'
        records = dict(daily.entries())
        with tempfile.TemporaryDirectory() as tmp, patch.object(daily,'QUEUE',Path(tmp)):
            key = daily.choose(day, records)
            self.assertEqual(key,'2015-12-28-alan-wong-s')
            meal = records[key]
            folder = Path(tmp)/day
            folder.mkdir()
            daily.write(folder/'brief.json',dict(day=day,id=key,meal=meal))
            self.assertNotEqual(key,daily.choose(day,records))
            copy = daily.compose(day,key,meal)
            self.assertIn("On the restaurant's menu",copy['x'])
            self.assertIn('not made public',copy['instagram'])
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
