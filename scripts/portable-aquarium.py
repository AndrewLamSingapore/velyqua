"""Portable VELYQUA synthetic teaching laboratory — not an animal-care tool.

Only the five fictional scenarios from src/product/syntheticAquarium.ts
are accepted. No user tank readings, device controls, predictions of animal
health, storage, network or model calls. Python 3.10+ standard library only.
"""
import argparse
from decimal import Decimal, ROUND_HALF_UP, localcontext
import json
import math

SCENARIOS = ("baseline", "missing", "stale", "nitrite", "nitrate")
LIMITATION = "Arithmetic estimate only. It does not predict biological change, mixing error or future waste production."


def bounded_number(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError("Expected a finite synthetic number between 0 and 100")
    try:
        number = float(value)
    except OverflowError as exc:
        raise ValueError("Expected a finite synthetic number between 0 and 100") from exc
    if not math.isfinite(number) or not 0 <= number <= 100:
        raise ValueError("Expected a finite synthetic number between 0 and 100")
    return number


def round_js_one(value):
    # JS toFixed rounds the exact binary floating-point value, not the
    # shortest decimal spelling of it. Inputs here are nonnegative and bounded.
    with localcontext() as context:
        context.prec = 80
        return float(Decimal.from_float(value).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def teaching_recommendation(scenario):
    # This is a projection for the fixed synthetic fixtures ONLY. The owning
    # TypeScript engine remains authoritative for arbitrary readings and records.
    if scenario == "missing":
        return {
            "state": "more_information_needed",
            "title": "One water test will make this clearer",
            "action": "Record fresh tests for nitrite",
            "reason": "VELYQUA will not claim the tank is clear while a decision-critical reading is missing.",
            "confidence": "limited", "estimatedMinutes": 5,
            "evidence": ["Missing nitrogen-cycle reading"],
        }
    if scenario == "stale":
        return {
            "state": "more_information_needed",
            "title": "Your water picture needs verification",
            "action": "Run fresh tests for nitrite",
            "reason": "A decision-critical reading is stale, future-dated, malformed or has an unsupported unit.",
            "confidence": "limited", "estimatedMinutes": 5,
            "evidence": ["Freshness rule OA-FW-001"],
        }
    if scenario == "nitrite":
        return {
            "state": "needs_attention",
            "title": "Confirmed reading needs attention",
            "action": "Verify the result now and prepare a conservative partial water change.",
            "reason": "Nitrite is above zero in a confirmed recent test.",
            "confidence": "strong", "estimatedMinutes": 10,
            "evidence": ["Fresh confirmed owner reading", "Rule OA-FW-URG-001"],
        }
    if scenario == "nitrate":
        return {
            "state": "needs_attention",
            "title": "Nitrate is worth reducing",
            "action": "Preview a modest water change",
            "reason": "The latest nitrate reading is 60 mg/L. VELYQUA recommends comparing small changes before acting.",
            "confidence": "strong", "estimatedMinutes": 5,
            "evidence": ["Latest nitrate reading", "Rule OA-FW-NO3-001"],
        }
    if scenario == "baseline":
        return {
            "state": "all_clear",
            "title": "Nothing urgent stands out",
            "action": "No action needed now",
            "reason": "Recent ammonia and nitrite are zero, and nitrate is below the current attention threshold.",
            "confidence": "strong", "estimatedMinutes": 0,
            "evidence": ["Recent confirmed water test", "Rule set 0.1.0"],
        }
    raise ValueError("Unknown teaching scenario")


def laboratory(scenario, percentage, source_nitrate):
    if scenario not in SCENARIOS:
        raise ValueError("Unknown teaching scenario")
    percentage, source_nitrate = bounded_number(percentage), bounded_number(source_nitrate)
    current = 60 if scenario == "nitrate" else 30
    fraction = percentage / 100
    estimated = round_js_one(current * (1 - fraction) + source_nitrate * fraction)
    return {
        "schema": 1,
        "synthetic_only": True,
        "scenario": scenario,
        "model_calls": 0,
        "actuation_allowed": False,
        "recommendation": teaching_recommendation(scenario),
        "preview": {
            "percentage": percentage,
            "currentNitrate": current,
            "sourceNitrate": source_nitrate,
            "estimatedNitrate": estimated,
            "limitation": LIMITATION,
        },
        "disclosure": "Fictional teaching scenario only; quoted rule output is not a recommendation for any real aquarium. No real measurements or equipment are connected.",
        "disclosure_zh": "仅限虚构教学情景。规则输出不适用于任何真实鱼缸；未连接实际检测记录或设备。",
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scenario", required=True, choices=SCENARIOS)
    parser.add_argument("--percentage", required=True, type=float)
    parser.add_argument("--source-nitrate", required=True, type=float)
    args = parser.parse_args()
    try:
        print(json.dumps(laboratory(args.scenario, args.percentage, args.source_nitrate),
                         ensure_ascii=True, indent=2, allow_nan=False))
    except ValueError as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
