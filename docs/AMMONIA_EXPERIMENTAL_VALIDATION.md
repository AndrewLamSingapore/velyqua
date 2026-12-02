# Ammonia experimental validation — candidate v0.1.0

Date: 2 December 2026. No physical data supplied. Source-only evaluation framework; fixture results are software tests, not scientific evidence.

## Two separate questions
1. Does the equilibrium estimate agree with an independently measured molecular NH3 reference, in the same sample context and within a predeclared time window?
2. Does prospective fusion improve real event warnings over the same periodic-testing schedule? This is the existing Prototype V0 question, not established by agreement on question 1. No warning labels or thresholds are invented here.

## Session protocol (complete before collection)
Record session ID, experiment protocol revision, planning/start/end times, tank/sample identity, reference method suitability, raw record locations, independent reviewer, input age/skew rules, allowed reference skew, predeclared inclusion/exclusion and error acceptance criteria. Leave acceptance criteria unset until scientific review. Use separate independent molecular NH3 reference measurement; a calculation using the same TAN/pH/temperature inputs is not an independent reference. Evidence of independence and reference validity must be checked externally; the adapter checks assertions only. Model output must be recorded before reference result becomes available; retrospective timestamps alone do not prove this. Record interventions and maintain normal care; no harmful livestock exposures. Use non-livestock reference samples where appropriate under qualified supervision.

## Analysis
The local evaluator recomputes nominal estimates from provenance-qualified records at an explicit evaluation clock. Reject duplicated case/reference IDs, out-of-window observations, unsupported units, shared instrument/raw reference identity, mismatched tanks and references available before or at the evaluation clock. Preserve each exclusion reason and denominator; no metrics for zero eligible pairs. Report signed error (estimate minus reference), mean bias, mean absolute error and root mean squared error, all in molecular NH3 mg/L. Count conditional sensitivity range inclusion only where bounds exist; this is descriptive inclusion, not confidence calibration. Reference error itself is unquantified unless separately established. This implementation is a conservative pairing policy and does not establish sample custody, true independence, or actual prospective execution.

A separate helper records before/after signed residual change against the same instrument, method, unit and stated standard. No drift threshold, rate, correction or automatic calibration acceptance is assigned.

## Next evidence gates
Collect real reviewed records, independently authenticate reference and calibration evidence, retain raw artifacts and locked output receipts, assess method uncertainty and systematic bias, and evaluate agreement on held-out data. For predictive fusion, preregister independent event definitions and comparable warning rules; compare matched periods against the periodic baseline using true warnings, misses, false alarms, lead time, incremental information and cost, as specified in prototype/EXPERIMENT_PROTOCOL.md. Never claim forecasting or improved welfare from this agreement evaluator. No production integration, hardware operation or Vercel work.
