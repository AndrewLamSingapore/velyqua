"""Offline synthetic temperature-error interval experiment, not a care rule."""
import math
import random
from fractions import Fraction
from statistics import mean

ALPHAS = (Fraction(1, 20), Fraction(1, 10), Fraction(1, 5))


def calibrated_radius(errors, alpha=Fraction(1, 10)):
    """Finite sample split-conformal absolute-residual order statistic.

    Returns None when no finite rank is available. Coverage requires
    exchangeability; no claim applies to actual or dependent tank readings.
    """
    if alpha not in ALPHAS:
        raise ValueError("Unsupported predeclared alpha")
    if not isinstance(errors, (list, tuple)) or not 1 <= len(errors) <= 2000:
        raise ValueError("Expected 1–2000 synthetic residuals")
    if any(type(x) not in (int, float) or not -100 <= x <= 100
           or not math.isfinite(x) for x in errors):
        raise ValueError("Invalid synthetic residual")
    rank = math.ceil((len(errors)+1)*(1-alpha))
    return None if rank > len(errors) else sorted(abs(x) for x in errors)[rank-1]


def _metrics(errors, radius):
    if radius is None:
        return {"available": 0, "covered": 0, "coverage": None, "width": None}
    return {"available": len(errors),
            "covered": sum(abs(x) <= radius for x in errors),
            "coverage": mean(abs(x) <= radius for x in errors),
            "width": 2*radius}


def experiment():
    """Locked synthetic fixture: no user data, network, model or sensor."""
    # Different random streams for calibration and each held-out family.
    def errors(seed, sigma, bias, count):
        rng = random.Random(seed)
        return [rng.gauss(bias, sigma) for _ in range(count)]
    calibration = errors(2026121101, .8, 0, 100)
    radius = calibrated_radius(calibration)
    families = {"matched": errors(2026121102, .8, 0, 300),
                "variance_shift": errors(2026121103, 1.6, 0, 300),
                "bias_shift": errors(2026121104, .8, 1.5, 300)}
    # Fixed-width teaching comparator, NOT the current TypeScript forecast.
    baseline = 1.
    return {"synthetic_only": True, "target_coverage": .9,
            "calibration_count": len(calibration), "candidate_radius": radius,
            "baseline_radius": baseline,
            "families": {name: {"fixed": _metrics(values, baseline),
                                "calibrated": _metrics(values, radius)}
                         for name, values in families.items()},
            "limitations": "Independent fictional residual draws, not actual forecasts. "
                           "Distribution shift can break coverage. No care, diagnosis, "
                           "safety, physical sensing or actuation authority."}


if __name__ == "__main__":
    import json
    print(json.dumps(experiment(), indent=2, allow_nan=False))
