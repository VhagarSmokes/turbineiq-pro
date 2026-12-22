import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from backend.analysis import d, SENSORS
from backend.quality import evaluate, metrics
from monitor import record


class Checks(unittest.TestCase):
    def test_batch(self):
        rows = [SENSORS + ["CO", "NOX"]] + [
            r[:9] + [d["CO"]["actual"][i], d["NOX"]["actual"][i]]
            for i, r in enumerate(d["samples"])
        ]
        encode = lambda records: "\n".join(
            ",".join(map(str, r)) for r in records
        ).encode()
        out = evaluate(encode(rows + [rows[1]]))
        self.assertEqual(out["duplicates"], 1)
        self.assertEqual(out["results"]["CO"]["interval"]["test"], 67)
        self.assertEqual(out["results"]["NOX"]["n"], 100)
        with TemporaryDirectory() as tmp:
            self.assertEqual(record(Path(tmp), out), 1)
            self.assertEqual(record(Path(tmp), out), 2)
        with self.assertRaises(ValueError):
            evaluate(encode([rows[0], rows[1][:-1] + [-2]]))
        with self.assertRaises(ValueError):
            evaluate(encode([rows[0], rows[1][:-1] + ["NaN"]]))

    def test_metric(self):
        r = metrics([(1, 1), (2, 4)])
        self.assertEqual((r["mae"], r["mse"], r["r2"]), (1, 2, -7))
        self.assertIsNone(metrics([(0, 0)])["r2"])
