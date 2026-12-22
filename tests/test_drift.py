import unittest
from backend.drift import histogram, psi, report
from backend.analysis import d


class SensorShift(unittest.TestCase):
    def test_bins(self):
        self.assertEqual(histogram([0, 1, 2, 3], [1, 3]), [1, 2, 1])
        self.assertEqual(psi([2, 0], [2, 0]), 0)
        self.assertGreater(psi([100, 1], [1, 100]), 1)
        with self.assertRaises(ValueError):
            histogram([float("nan")], [1])

    def test_contract(self):
        self.assertEqual(report(d["samples"][:49])["status"], "insufficient")
        r = report(d["samples"])
        self.assertEqual(set(d["features"]), {f["feature"] for f in r["features"]})
        for x in r["features"]:
            self.assertEqual(sum(x["observed"]), len(d["samples"]))
            self.assertEqual(sum(x["reference"]), 29342)
        self.assertGreater(
            report([d["samples"][0]] * 100)["features"][0]["psi"],
            r["features"][0]["psi"],
        )
