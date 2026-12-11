"""Portable VELYQUA synthetic teaching laboratory — not an animal-care tool.

The five fictional scenarios and bounded, explicitly synthetic preview fixtures
are accepted. No user tank readings, device controls, predictions of animal
health, storage, network or model calls. Python 3.10+ standard library only.
"""
import argparse
from decimal import Decimal, ROUND_HALF_UP, localcontext
import json
import math
from datetime import datetime, timezone
import re
import sys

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


def arithmetic_preview(current, source, percentage):
    current, source, percentage = map(bounded_number, (current, source, percentage))
    fraction = percentage / 100
    return {
        "percentage": percentage, "currentNitrate": current,
        "sourceNitrate": source,
        "estimatedNitrate": round_js_one(current * (1 - fraction) + source * fraction),
        "limitation": LIMITATION,
    }


def utc_milliseconds(value):
    if not isinstance(value, str) or not re.fullmatch(
        r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z", value
    ):
        raise ValueError("Expected canonical UTC timestamp")
    return datetime.fromisoformat(value[:-1] + "+00:00").astimezone(timezone.utc)


def synthetic_preview(fixture):
    """Mirror the owning preview for bounded fictional canonical UTC records.

    Invalid or ambiguous timestamps fail closed; stale nitrate is permitted for
    arithmetic only, matching the current owning TypeScript preview.
    """
    if not isinstance(fixture, dict) or set(fixture) != {
        "synthetic_only", "readings", "sourceWaterNitrate", "percentage", "now"
    } or fixture["synthetic_only"] is not True:
        raise ValueError("Only explicitly synthetic preview fixtures are accepted")
    readings = fixture["readings"]
    if not isinstance(readings, list) or len(readings) > 64:
        raise ValueError("Expected bounded fixture readings")
    try:
        now = utc_milliseconds(fixture["now"])
        source = bounded_number(fixture["sourceWaterNitrate"])
        percentage = bounded_number(fixture["percentage"])
        selected = []
        for reading in readings:
            if not isinstance(reading, dict) or not set(reading) <= {
                "parameter", "unit", "value", "observedAt", "sampleSource"
            }:
                raise ValueError("Invalid synthetic reading")
            if reading.get("parameter") != "nitrate" or reading.get("sampleSource") == "tap":
                continue
            if reading.get("sampleSource") not in (None, "tank"):
                return None
            selected.append((utc_milliseconds(reading.get("observedAt")), reading))
        if not selected:
            return None
        newest = max(instant for instant, _ in selected)
        if newest > now:
            return None
        values = []
        for instant, reading in selected:
            if instant != newest:
                continue
            if reading.get("unit") != "mg/L":
                return None
            values.append(bounded_number(reading.get("value")))
        if len(set(values)) != 1:
            return None
        return arithmetic_preview(values[0], source, percentage)
    except (ValueError, OverflowError):
        return None


def preview_fixtures():
    raw = sys.stdin.buffer.read(131073)
    if len(raw) > 131072:
        raise ValueError("Fixture input exceeds byte limit")
    fixtures = json.loads(raw)
    if not isinstance(fixtures, list) or len(fixtures) > 128:
        raise ValueError("Expected bounded fixture batch")
    print(json.dumps([synthetic_preview(fixture) for fixture in fixtures], allow_nan=False))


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
    return {
        "schema": 1,
        "synthetic_only": True,
        "scenario": scenario,
        "model_calls": 0,
        "actuation_allowed": False,
        "recommendation": teaching_recommendation(scenario),
        "preview": arithmetic_preview(current, source_nitrate, percentage),
        "disclosure": "Fictional teaching scenario only; quoted rule output is not a recommendation for any real aquarium. No real measurements or equipment are connected.",
        "disclosure_zh": "仅限虚构教学情景。规则输出不适用于任何真实鱼缸；未连接实际检测记录或设备。",
    }


def main():
    if sys.argv[1:] == ['--preview-fixtures']:
        try:
            preview_fixtures()
        except (ValueError, UnicodeError) as exc:
            print(str(exc), file=sys.stderr)
            sys.exit(2)
        return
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
