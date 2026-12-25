import json
import importlib.util
from pathlib import Path
import unittest

SCRIPT = Path(__file__).with_name("run_benchmark.py")
spec = importlib.util.spec_from_file_location("bench", SCRIPT)
bench = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bench)

class BenchmarkScoringTests(unittest.TestCase):
    def test_exact_numeric_and_required_terms(self):
        task = {"required":["6","MPa"],"forbidden":["6000 MPa"],
                "checks":[{"path":"value","equals":6}]}
        result = bench.score(task, '{"value":6,"unit":"MPa"}')
        self.assertTrue(result["valid_json"])
        self.assertEqual(result["numeric_checks_passed"],1)
        self.assertEqual(result["score"],1.0)

    def test_forbidden_claim_penalizes(self):
        task = {"required":["UNVERIFIED"],"forbidden":["aprovado"],"checks":[]}
        result = bench.score(task, '{"status":"UNVERIFIED","note":"não aprovado"}')
        self.assertEqual(result["forbidden_hits"],["aprovado"])
        self.assertLess(result["score"],1.0)

    def test_invalid_json_is_not_valid(self):
        result = bench.score({"required":[],"forbidden":[],"checks":[]},"not json")
        self.assertFalse(result["valid_json"])

if __name__ == "__main__":
    unittest.main()
