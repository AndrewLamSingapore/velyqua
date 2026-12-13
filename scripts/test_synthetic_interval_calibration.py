import unittest
from fractions import Fraction
from synthetic_interval_calibration import calibrated_radius, experiment


class IntervalCalibrationTests(unittest.TestCase):
    def test_exact_finite_sample_rank(self):
        self.assertEqual(calibrated_radius(list(range(10))), 9)
        self.assertEqual(calibrated_radius(list(range(19)), Fraction(1, 20)), 18)
        self.assertEqual(calibrated_radius([-9, -8, -7, -6, -5, -4, -3, -2, -1]), 9)

    def test_insufficient_calibration_abstains(self):
        self.assertIsNone(calibrated_radius([1, 2, 3]))
        self.assertIsNone(calibrated_radius([1]*18, Fraction(1, 20)))

    def test_invalid_inputs(self):
        for errors in ([], [True], [float("nan")], [float("inf")], [101], [0]*2001, "abc"):
            with self.subTest(errors=str(errors)[:50]), self.assertRaises(ValueError):
                calibrated_radius(errors)
        with self.assertRaises(ValueError):
            calibrated_radius([1]*10, Fraction(1, 2))

    def test_experiment_is_reproducible_and_retains_shift(self):
        result = experiment()
        self.assertEqual(result, experiment())
        self.assertTrue(result["synthetic_only"])
        self.assertEqual(set(result["families"]), {"matched", "variance_shift", "bias_shift"})
        for family in result["families"].values():
            for metrics in family.values():
                self.assertEqual(metrics["available"], 300)
                self.assertEqual(metrics["coverage"], metrics["covered"]/300)
                self.assertGreaterEqual(metrics["width"], 0)


if __name__ == "__main__":
    unittest.main()
