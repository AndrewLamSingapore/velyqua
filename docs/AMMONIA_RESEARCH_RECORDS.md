# Ammonia research measurement records — v0.1.0

Date: 2 December 2026. Candidate-only, local experimental adapter. Not a replacement for the frozen Observation v1 specification, prototype reference-test schema, raw telemetry or existing Tank Reading. No migration, capture UI, persistence, authentication or physical instrument validation.

## Record checklist
| Field | Required evidence |
|---|---|
| Identity | Distinct observation ID, same tank ID, explicit tank sample, raw record reference |
| Origin | Physical reference assertion (synthetic and unknown are refused by this adapter) |
| Parameter | Exactly one total ammonia, pH and Celsius temperature |
| Reporting | Original numeric value, explicit total ammonia mass convention or matching pH/Celsius unit |
| Timing | Canonical UTC observation and recording timestamps |
| Method | Instrument/kit identity (include serial or lot where relevant), method, procedure reference |
| Verification | Documented check/reference, result, verified-at and valid-until timestamps as defined by the experiment protocol |
| Quality | Explicit confirmation and valid-quality assertion |
| Optional bounds | Lower and upper absolute bounds, matching unit/convention, source reference for each |

Checks must be valid at observation time. The model separately enforces caller-supplied freshness and alignment. No default calibration lifetime or instrument accuracy is invented. Reference strings and pass assertions are not authenticated by this adapter. Review method suitability, lot expiry, calibration certificates, reference material and traceability externally before accepting any physical experiment. An absent/incompatible bound suppresses the interval; malformed bounds produce an unavailable interval. The nominal result is explicitly experimental, not validated care advice.

## Example collection worksheet (blank)
- Experiment ID / tank ID / sample source:
- Observation ID / raw reference / parameter:
- Observed at UTC / recorded at UTC:
- Original numeric value / reporting convention / unit:
- Instrument make/model/serial or kit lot / method / procedure revision:
- Reference standard or verification record / check result / verified at / valid until:
- Owner confirmation / quality evidence / notes:
- Documented lower bound / upper bound / unit / basis reference (leave absent if unknown):

Do not manufacture measurements or use fictional fixtures as physical records. Preserve raw material and any correction as separate evidence. No automatic unit inference, calibration transform, equipment command or decision-engine integration. Physical reference collection and scientific review are separate gates.
