import json
import sys
import tempfile
import unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from common import ROOT, check, read_json
from publish import publish, calendar_svg

class ToolTests(unittest.TestCase):
    def snapshot(self):
        return {'version':1,'publishedAt':'2026-01-01T12:00:00.000Z','asOfDate':'2026-01-01','username':'VadimLNN','stats':{'total':0,'completed':0,'attempts':0,'percentage':0,'activeDays':0,'currentStreak':0,'longestStreak':0,'xp':0,'level':1},'activity':[],'technologies':[],'achievements':[],'solutions':[],'labs':[]}
    def test_public_rejects_private_unknown_nested_and_boolean(self):
        schema=read_json(ROOT/'content/public-schema.json');data=self.snapshot();check(data,schema)
        data['notes']={}
        with self.assertRaises(ValueError):check(data,schema)
        del data['notes'];data['stats']['completed']=True
        with self.assertRaises(ValueError):check(data,schema)
    def test_publish_idempotent_preserves_readme_and_rejects_invalid(self):
        import shutil
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder);shutil.copytree(ROOT/'content',root/'content')
            (root/'README.md').write_text('Before\n<!-- PROGRESS:START -->old<!-- PROGRESS:END -->\nAfter')
            source=root/'input.json';source.write_text(json.dumps(self.snapshot()));publish(source,root)
            outputs=[root/'README.md',root/'progress/public.json',root/'progress/activity.svg'];before=[p.read_bytes() for p in outputs]
            publish(source,root);self.assertEqual(before,[p.read_bytes() for p in outputs])
            self.assertTrue(outputs[0].read_text().startswith('Before\n'));self.assertTrue(outputs[0].read_text().endswith('\nAfter'))
            source.write_text('{"kind":"private"}')
            with self.assertRaises(ValueError):publish(source,root)
            self.assertEqual(before,[p.read_bytes() for p in outputs])
    def test_svg_valid(self):
        import xml.etree.ElementTree as ET
        svg=ET.fromstring(calendar_svg(self.snapshot()));self.assertGreaterEqual(len(svg),365)

if __name__=='__main__':unittest.main()
