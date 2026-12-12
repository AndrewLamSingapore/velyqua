"""Bounded JSON interface for fictional aquarium teaching and arithmetic."""
import argparse
import json
import sys

from . import laboratory, synthetic_preview


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("Duplicate JSON field")
        result[key] = value
    return result


def reject_constant(value):
    raise ValueError("Non-finite JSON number")


def execute(request):
    if not isinstance(request, dict) or request.get("synthetic_only") is not True:
        raise ValueError("Explicit synthetic_only=true required")
    operation = request.get("operation")
    if operation == "teaching" and set(request) == {
        "synthetic_only", "operation", "scenario", "percentage", "source_nitrate"
    }:
        result = laboratory(request["scenario"], request["percentage"], request["source_nitrate"])
    elif operation == "preview" and set(request) == {
        "synthetic_only", "operation", "fixture"
    }:
        result = synthetic_preview(request["fixture"])
    else:
        raise ValueError("Unsupported operation or request fields")
    return {"schema": "velyqua.offline-aquatic.v1", "operation": operation,
            "synthetic_only": True, "authoritative": False, "actuation_allowed": False,
            "model_calls": 0, "result": result}


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    try:
        raw = sys.stdin.buffer.read(131073)
        if len(raw) > 131072:
            raise ValueError("Input exceeds byte limit")
        data = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_object,
                          parse_constant=reject_constant)
        output = json.dumps(execute(data), ensure_ascii=True, allow_nan=False)
        print(output)
    except (ValueError, UnicodeError, TypeError, RecursionError, OverflowError) as exc:
        print("Invalid synthetic request: " + type(exc).__name__, file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
