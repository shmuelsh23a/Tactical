# -*- coding: utf-8 -*-
"""
tools/make-scenario.py's covered trench: python3 -m unittest tools/test_make_scenario.py
"""
import importlib.util
import os
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("make_scenario", os.path.join(HERE, "make-scenario.py"))
make_scenario = importlib.util.module_from_spec(spec)
spec.loader.exec_module(make_scenario)


def pt(x, y):
    return {"x": float(x), "y": float(y)}


class CoveredTrench(unittest.TestCase):
    def test_is_a_tunnel_with_a_portal_at_each_free_end(self):
        # A T: a run east-west, and a leg north from its middle.
        legs = [{"points": [pt(0, 0), pt(20, 0), pt(40, 0)]}, {"points": [pt(20, 0), pt(20, -15)], "widthM": 1.2}]
        t = make_scenario.covered_as_tunnel("cv", "RED", legs, "trench 1")
        self.assertEqual(t["id"], "cv")
        self.assertEqual(t["side"], "RED")
        self.assertEqual([p["at"] for p in t["portals"]], [pt(0, 0), pt(40, 0), pt(20, -15)])
        self.assertEqual([p["id"] for p in t["portals"]], ["cv-1", "cv-2", "cv-3"])
        self.assertTrue(all("knownToEnemy" not in p for p in t["portals"]))
        self.assertEqual([leg["mobility"] for leg in t["legs"]], ["semiRestricted", "semiRestricted"])
        self.assertEqual([leg["widthM"] for leg in t["legs"]], [1, 1.2])
        self.assertEqual(t["chambers"], [])

    def test_is_refused_with_no_free_end(self):
        # A closed square: every end is another leg's.
        legs = [{"points": [pt(0, 0), pt(10, 0), pt(10, 10)]}, {"points": [pt(10, 10), pt(0, 10), pt(0, 0)]}]
        with self.assertRaises(make_scenario.SpecError):
            make_scenario.covered_as_tunnel("sq", "BLUE", legs, "trench 2")


if __name__ == "__main__":
    unittest.main()
