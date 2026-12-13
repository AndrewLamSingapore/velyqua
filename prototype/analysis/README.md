> Portfolio status: [STATUS.md](https://github.com/AndrewLamSingapore/orqevia/blob/main/STATUS.md) is the sole portfolio status reference. Each product owns its source, configuration, contracts and domain records. The [operational manifest](https://github.com/AndrewLamSingapore/orqevia/blob/main/governance/operational-manifest.json) provides dated ORQEVIA component and observation references; it does not establish deployment status.

# Prototype V0 Analysis

The analysis layer answers one question: **does fusion beat periodic testing alone?**

## Inputs

- continuous telemetry conforming to `../schema/telemetry.schema.json`;
- periodic/reference chemistry conforming to `../schema/reference-test.schema.json`;
- timestamped interventions/context;
- calibration and sensor-quality history;
- independently defined event labels where available.

## Baseline

Construct a periodic-testing-only baseline first. It receives no continuous telemetry-derived features.

## Fusion candidate

Begin with transparent, deterministic/time-series features before complex ML:

- rolling mean/median;
- rolling slope;
- rate of change;
- rolling variability;
- time-of-day baseline deviation;
- cross-parameter co-movement;
- contradiction checks;
- measurement age;
- calibration/quality state;
- time since intervention.

## Evaluation

Never report accuracy alone. Report event-level lead time, sensitivity, misses and false alarms. Compare every fusion version directly against the periodic baseline.

## Model discipline

- split development and evaluation periods where data volume permits;
- version every rule/model and feature set;
- avoid leakage from future reference tests into earlier predictions;
- retain raw data;
- distinguish correlation from causal explanation;
- report uncertainty and sample size;
- prefer a simpler model when performance is equivalent.

## Information-value ablation

Re-run evaluation after removing each continuous signal. A sensor earns its prototype cost when its removal materially worsens useful predictive performance or evidence quality.

Candidate comparisons:

```text
periodic tests only
+ temperature
+ temperature + pH
+ temperature + pH + conductivity/TDS
+ optional candidate sensor (e.g. DO)
```

The result should tell us what the cheapest sufficient instrument actually is.
## Ammonia reference agreement prerequisite
The candidate [ammonia experimental validation framework](../../docs/AMMONIA_EXPERIMENTAL_VALIDATION.md) evaluates chemical reference agreement and standard-check residual change separately from the V0 predictive experiment. It does not implement or prove the periodic-testing versus fusion comparator. Retain the original predictive evaluation gate above.

## Matched-window benchmark candidate
See [FUSION_BENCHMARK_PROTOCOL.md](../../docs/FUSION_BENCHMARK_PROTOCOL.md). Offline scoring of supplied matched decision streams reports pre-onset detection, misses, negative-window false alarms, unavailable decisions and paired lead-time gain. This does not generate the periodic baseline or fusion predictions; actual telemetry, predeclared labels, locked decisions, ablation, cost and prospective evidence remain required.


## Temperature-first bench agreement

Run locally (Node 22) with private records, never committed to the public repository:

```sh
node prototype/analysis/temperature-bench-agreement.cjs private-bench-input.json > private-bench-report.json
node --test prototype/analysis/telemetry-preflight-contract.cjs
```

Input is an object with three fields:
- `session`: existing preflight session (mode, plannedAt, receivedAt, tankId, inventory, records; see TELEMETRY_PREFLIGHT.md and the existing fixture tests).
- `plan`: sensorId, referenceInstrumentId, referenceCalibrationId, lockedAt (canonical UTC, no later than session start), expectedPairs (1–10000), maxSkewMs (nonnegative integer), referenceUncertaintyC (nonnegative stated uncertainty). Lock sampling slots, reference method, range and acceptance tolerances independently before collection; retain that plan privately.
- `pairs`: array of objects with a unique 1-based slot, sensorIndex (zero-based session.records index or null), reference (null or an object with id, rawRecord, instrumentId, calibrationId, source, quality, unit, value and observedAt). Use source replay for synthetic_fixture; use independent_reference_asserted for physical_records_asserted. Reference records require good quality, °C and canonical UTC. Raw record IDs must be unique and separate from sensor calibration reference.

Every planned slot appears as a paired assertion or an exclusion. Missing records remain in the denominator. Reused identities, duplicate slots or sensor indices invalidate input; unrelated qualified temperature records are explicitly reported as unpaired. Bias = sensor minus reference; MAE, RMSE and maximum absolute error are in °C; first-to-last residual change is descriptive, not a drift rate. Zero eligible pairs yields no metrics. The existing preflight/replay digest anchors the telemetry input; retain the full paired input and report and hash both independently. The CLI exit status only reflects whether the analysis result was available; it is not an admission verdict.

This tool evaluates supplied assertions. It cannot establish that a declared reference is independent, a protocol was actually locked prospectively, timestamps are genuine, or uncertainty and acceptance limits are scientifically appropriate. Independent physical review remains mandatory. The synthetic regression tests do not supply physical measurements. Do not use this output for aquarium safety, prediction, or actuation. See the [VCIA first milestone](../../docs/VCIA.md).
