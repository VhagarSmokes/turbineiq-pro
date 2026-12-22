import unittest
from pathlib import Path
import json
import sys
sys.path.insert(0,str(Path('research').resolve()))


class ProtocolTests(unittest.TestCase):
    def test_frozen_parameters(self):
        from protocol import load_protocol
        for gas in ('CO','NOX'):
            expected=json.loads(Path('research',gas+'.json').read_text())
            protocol=load_protocol(gas)
            self.assertEqual(len(protocol),10)
            self.assertEqual(protocol,[t['params'] for t in expected['trials']])
            self.assertTrue(all('cv' not in p for p in protocol))

    def test_changed_manifest_rejected(self):
        from protocol import decode_protocol
        with self.assertRaises(ValueError):
            decode_protocol(b'{"CO": []}', 'CO')
