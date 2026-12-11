"""End-to-end offline synthetic interface qualification."""
import json
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]


def invoke(raw):
    return subprocess.run([sys.executable, "-m", "aquatic_core"], cwd=ROOT,
                          input=raw, text=True, capture_output=True, timeout=15)


class AquaticCoreTests(unittest.TestCase):
    def run_case(self, operation, **fields):
        response = invoke(json.dumps({"synthetic_only":True,"operation":operation,**fields}))
        self.assertEqual(response.returncode,0,response.stderr)
        data = json.loads(response.stdout)
        self.assertEqual(data["schema"],"velyqua.offline-aquatic.v1")
        self.assertFalse(data["authoritative"])
        self.assertFalse(data["actuation_allowed"])
        self.assertEqual(data["model_calls"],0)
        return data["result"]

    def test_fictional_teaching_scenarios(self):
        for scenario in ("baseline","missing","stale","nitrite","nitrate"):
            result = self.run_case("teaching",scenario=scenario,percentage=25,source_nitrate=10)
            self.assertTrue(result["synthetic_only"])
            self.assertFalse(result["actuation_allowed"])
            self.assertEqual(result["preview"]["estimatedNitrate"],47.5 if scenario=="nitrate" else 25)

    def test_preview_evidence(self):
        reading = {"parameter":"nitrate","unit":"mg/L","value":30,
                   "observedAt":"2026-12-10T23:00:00.000Z","sampleSource":"tank"}
        fixture = {"synthetic_only":True,"readings":[reading],"sourceWaterNitrate":10,
                   "percentage":25,"now":"2026-12-11T00:00:00.000Z"}
        self.assertEqual(self.run_case("preview",fixture=fixture)["estimatedNitrate"],25)
        for readings in ([],[{**reading,"sampleSource":"tap"}],
                         [reading,{**reading,"value":40}],
                         [{**reading,"observedAt":"2026-12-12T00:00:00.000Z"}]):
            self.assertIsNone(self.run_case("preview",fixture={**fixture,"readings":readings}))

    def test_reject_unsafe_or_malformed_envelopes(self):
        for raw in ('{}','{"synthetic_only":false}',
                    '{"synthetic_only":true,"synthetic_only":true}',
                    '{"synthetic_only":true,"operation":"teaching","scenario":"baseline","percentage":NaN,"source_nitrate":10}',
                    '{"synthetic_only":true,"operation":"preview","fixture":{"synthetic_only":false}}',
                    '{"synthetic_only":true,"operation":"actuate"}',' '*131073):
            result = invoke(raw)
            self.assertEqual(result.returncode,2,result.stderr)
            self.assertEqual(result.stdout,"")


if __name__ == "__main__":
    unittest.main()
