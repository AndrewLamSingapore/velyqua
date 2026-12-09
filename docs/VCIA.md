# VELYQUA Computational Intelligence Architecture (VCIA)

**Revision:** 0.1 — candidate architecture consolidation, 9 December 2026.
**Scope:** existing freshwater, manual-first product and observe-only research. No new runtime, release, science or portfolio status claim.

Source baseline: [VELYQUA 74084a0](https://github.com/AndrewLamSingapore/velyqua/tree/74084a0c97d782abfb0d3bfd336749d4e6d4ddf1). Shared reference: [ORQEVIA 7a98610](https://github.com/AndrewLamSingapore/orqevia/tree/7a9861034f2fae21cbe98e4cd278348473514e99). Follow the current [portfolio pointer](https://github.com/AndrewLamSingapore/orqevia/blob/main/STATUS.md) for portfolio claims; the historical operational manifest is not live status.

## Design decision

Observe → qualify evidence → understand → predict (research only) → decide → verify → learn.

VCIA names the existing domain architecture and its bounded research trajectory, not a new service or management hierarchy. Retain the existing repository, modular TypeScript implementation, native/local-first product and optional adapters. No additional gateway, database, agent, approval layer or repository is required. The existing API boundary is sufficient until measured integration needs justify change. Product requirements, [ADR-004/005/008/010/011/012](ARCHITECTURE_DECISIONS.md), [Product Constitution](PRODUCT_CONSTITUTION.md), and the [capability registry](../src/os/capabilities.ts) remain authoritative. This document is a navigation and execution map, not a parallel source of truth.

| Logical function | Existing source or contract | Boundary and next evidence |
|---|---|---|
| Observation | [acquisition](../src/observations/acquisition.ts), [telemetry](../src/telemetry/pipeline.ts), [prototype schema](../prototype/schema/telemetry.schema.json) | Manual records work independently of sensors; physical acquisition unqualified. |
| Evidence qualification | [preflight](../prototype/analysis/TELEMETRY_PREFLIGHT.md), [reading validation](../src/domain/readingValidation.ts), [observation status](observation-implementation-status.md) | Preserve raw bytes, units, identity, calibration, timestamps and exclusions; missing or invalid evidence never supplies reassurance. Frozen observation flags/reasons and durable replay remain separate open gates. |
| Environmental computation | [ammonia speciation](../src/domain/ammoniaSpeciation.ts), [thermal twin](../src/domain/thermalTwin.ts) | Experimental estimates remain estimates; explicit clock, model version, inputs and assumptions. No new threshold or physical accuracy claim. |
| Biological observation | [animal–environment research](ANIMAL_ENVIRONMENT_INTELLIGENCE.md) | Keeper reports are observations, not diagnoses. Camera-based group behaviour and individual recognition remain research. |
| Predictive research | [fusion benchmark](../src/domain/fusionBenchmark.ts), [V0 protocol](../prototype/EXPERIMENT_PROTOCOL.md) | Synthetic tests establish code behaviour only. Prospective independent labels, fair baseline and held-out evaluation before any promotion. |
| Decision and outcomes | [decision engine](../src/domain/decisionEngine.ts), [local record storage](../src/storage/sqliteTankStore.ts), [roadmap](ROADMAP_AND_RELEASE_GATES.md) | Reviewed deterministic rules govern care; outcome learning is an acceptance target, not automatic model retraining or proof of causality. |

## Dependency and authority boundaries

Observation and qualification provide admissible evidence to computations. Experimental predictions cannot directly command the care engine or overwrite an observation. An approved decision is produced only by the existing product rule boundary; human keepers retain consequential action authority. Record outcomes separately, including no intervention and confounders. An outcome association is not causal evidence. No automatic equipment control, disease diagnosis, medication advice, fabricated safety threshold or model-directed livestock exposure. Missing evidence triggers verification or abstention according to the owning rules.

VELYQUA owns its domain data, calculations, safety policy and product state. ORQEVIA provides shared interoperability/orchestration contracts, not aquatic scientific authority; existing trust adapters do not prove deployed integration. Source/CI, deployment/runtime, physical/scientific evidence and customer acceptance remain separate. Do not modify portfolio Verified status. No production credentials, owner records, identifiable media or raw private hardware receipts in public Git.

## First founding-laboratory milestone: one trusted temperature observation

Use the existing [Founding Tank](../FOUNDING_TANK.md) only after confirming current availability and normal care; its August baseline is historical. Do not infer its current location, livestock, water volume or sensor availability. Reuse the [commissioned ESP32-S3](ESP32_S3_COMMISSIONING_20260915.md) only after confirming the actual board and present condition. Historical synthetic commissioning is not physical sensing. The [BOM](../prototype/BOM.md) and [V0 protocol](../prototype/EXPERIMENT_PROTOCOL.md) govern the experiment.

1. Inventory the exact probe, interface, manufacturer documentation, serial/asset identity, electrical compatibility, waterproofing suitability, reference thermometer and safe power arrangement. No wiring or purchase selection on guessed specifications.
2. Prepare a non-livestock bench setup. Define reference method, measurement range, cadence, paired sampling/time skew, warm-up, repeatability, bias, drift, missing-data criteria and acceptance tolerances before collection; obtain qualified review as appropriate. Unset tolerances mean the test is not admitted for acceptance.
3. Record actual UTC and monotonic/sequence information; preserve raw observations, original unit, device/firmware revision, calibration/reference identity, quality flags and correction history. Never transform synthetic uptime into real timestamps.
4. Compare paired physical measurements against the independent reference in safe bench conditions. Include restart/reconnect, dropout, clock and repeatability tests; preserve every exclusion. Run existing offline preflight/replay tools as applicable; the preflight is structural, not a calibration certificate. A temperature-only pilot must not be passed off as a complete three-signal V0 dataset.
5. Retain private immutable raw artifacts and SHA-256 receipts, report sample count, bias, MAE, maximum absolute deviation, drift, missing/duplicate counts and reference uncertainty. Publish only sanitized results and limitations. Independent review must verify evidence and predeclared acceptance criteria. If these fail, repair/retest or reject the sensor.
6. Only after safe bench admission and current tank confirmation, observe normal care passively. Add pH and raw conductivity sequentially after their own qualification. Periodic reference chemistry and intervention logs remain necessary for the full V0 comparison.

**Exit:** dated, independently reviewable paired physical records and reference evidence, reproducible analysis, and a scoped admission decision. No claim of improved prediction, real-tank safety or animal welfare from this milestone alone.

## Subsequent gates (existing protocols, not additional approvals)

- Full V0: characterized pH, temperature and conductivity; aligned reference chemistry and documented husbandry; same periodic comparator available to both arms.
- Predictive evaluation: preregister labels, horizon, comparator, minimum evaluable events, false-alarm/lead-time acceptance, stopping criteria and holdout strategy before opening results. Report uncertainty, misses, false alarms per observation time, lead time, incremental value, maintenance/cost, and negative findings. No harmful perturbations or outcome leakage. A single tank establishes feasibility, not generalization.
- Biological observation: only after environmental admission; explicitly consented, bounded, read-only group-level observation; validate labels/occlusion and confounders. No proxy as direct dissolved oxygen or disease.
- Product promotion: use existing release gates, reviewed rule changes, versioned tests, device/privacy acceptance, rollback and withdrawal. Continue manual-first care independently of research.

## Intelligence intake and execution priority

Use [existing research ingestion](../research/INGESTION_PROTOCOL.md) and [opportunity registry](../research/registry/opportunities.json); link each relevant external finding to a canonical opportunity, source, limitation and falsifiable experiment. The external Breakthrough Watch is an input, not an automated authority. No automatic promotion or duplicate registry. Prioritize physical evidence and scientific review; defer new platform services, broader capability expansion and branding work unless they remove an evidenced bottleneck. This is prioritization, not a pause on reliability or safety fixes.

## Change and rollback

This candidate adds a navigable architecture and the first bench milestone; no application behaviour, contracts, capabilities, release gates, data storage, production deployment or existing research maturity changes. Existing policies and tests remain unchanged. Revert the documentation commit if the map conflicts with authoritative sources; correct evidence with retained history. Do not declare any milestone completed without its actual evidence.
