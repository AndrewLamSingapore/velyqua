# Source maturity audit — 2 December 2026

Pinned app main: `164aa55e4cf96dba15d57760b190bd72aa2f80de`. Website main: `8316c6b5ed087ed46bc40bec4613cbd313aa44b8`. Shared governance reference: ORQEVIA `c2ea460cb94f00e733836439b86ca3b9c30ed2db` (read-only). App Quality and STATUS workflows at the pinned main passed. Hosting operations are deferred; this is not a live runtime or security acceptance.

| Area | Source evidence | Remaining gate |
|---|---|---|
| Manual capture and decisions | App.tsx, decisionEngine.ts, capabilities.ts | Reject invalid stored inputs; clinical review and physical device evidence |
| Public proof | publicProofScenario.ts, Phase 3B audit | Synthetic only; no observed oxygen/behaviour or welfare outcome |
| Nitrogen fusion | AMMONIA_TOXICITY_FUSION_V1.md | Reviewed reporting convention, alignment/freshness, golden vectors and prospective evaluation |
| Observation acquisition | acquisition.ts, observation implementation status | Frozen flag/reason tables, durable replay, real CRC-valid calibrated hardware |
| Owner records | ROADMAP_AND_RELEASE_GATES.md | Disposable test accounts, device durability, isolation, restore and deletion |
| Website | website CINEMATIC-RELEASE-20261202.md | Local concept art and educational mockup, not real evidence |

## Immediate candidate
Structural invalid nitrogen measurements (negative, non-finite, unsupported unit or invalid date) must not justify all-clear or clear an uncertain test. Invalid inputs to nitrate preview and comparison must not produce meaningless arithmetic. The app's existing canonical nitrogen unit is mg/L; no conversions or new biological thresholds are introduced. Existing unlabelled historical readings remain supported; tap readings remain excluded from tank decisions. Retain source records unchanged and request verification instead of deleting or silently replacing records. This change is limited to domain logic and regression tests.

## Next priorities
Complete issue #1 concern triage against its acceptance cases, with aquatic-safety review before adding guidance. Issue #3 physical fusion requires real bench data, calibration and non-harmful prospective tests. Do not infer dissolved oxygen from behaviour alone, claim disease diagnosis, or actuate equipment. Native distribution, account security and scientific validation remain separate acceptance gates. No new claims of validated science or live release.
