# Historical branch reconciliation — 9 December 2026

Baseline: [5f177b3](https://github.com/AndrewLamSingapore/velyqua/commit/5f177b3181c9f8f299d00d196c05826400438eea). This is a source reconciliation register, not a scientific validation or production acceptance. Compare against that revision, not an older branch. Preserve current runtime, dependencies and evidence gates. No branch was deleted during this audit.

| Branch | Ahead / behind | Disposition |
|---|---:|---|
| audit/engineering-evidence-2026-11-18 | 1 / 79 | Historical audit; retain [dated source](https://github.com/AndrewLamSingapore/velyqua/tree/dcd4a602cdc9d1297119944808c5b40d714858cc); do not present as current release. |
| backup/pre-cross-project-contracts-20260826 | 0 / 164 | Already ancestor; redundant as active development. |
| backup/pre-prime-experiment-execution-20260827 | 0 / 164 | Already ancestor; redundant as active development. |
| checkpoint/pause-2026-08-28-1756-sgt | 0 / 154 | Already ancestor. |
| checkpoint/production-reference-2026-08-28-1756-sgt | 0 / 158 | Already ancestor; preserve if explicitly needed for operational rollback documentation. |
| checkpoint/public-access-ready-2026-08-30 | 3 / 142 | Superseded access checkpoint, retain dated evidence at eaea715801389710cd5ea29af1aebdab8f0e18b5; no wholesale app revert. |
| checkpoint/resume-complete-2026-08-29-0910-sgt | 0 / 153 | Already ancestor. |
| checkpoint/2026-08-18-pre-ssot-edge | 0 / 202 | Already ancestor. |
| codex/current-dependency-integration-20261013 | 1 / 88 | Historical dependency candidate; retain newer qualified lockfile. |
| codex/issue-1-concern-triage | 3 / 183 | Integrated release [#140](https://github.com/AndrewLamSingapore/velyqua/pull/140); historical audio and source at 9c9e864e3596de612b718f2bae259e3248dfe458; don't restore obsolete branding or unreviewed assets. |
| codex/orqevia-velyqua-brand-20261013 | 2 / 87 | Current README and portfolio retirement #132 supersede earlier branding. |
| codex/seo-20261016 | 1 / 87 | Current public-demo/index.html already contains canonical, description, Open Graph, Twitter and structured metadata. |
| codex/status-md-migration-20260922 | 2 / 104 | Status changes superseded by #79 and #132. Recover missing monitor tool resolution and mutex cleanup in this reconciliation; hardware acceptance remains untested. |
| docs/cloud-support-presentation-2026 | 1 / 79 | Archived educational proposal, GCP not deployed; retain commit 246690d60118b3889d60c780bd597f6b70f196d7. |
| docs/optional-export-shape-20260917 | 1 / 105 | Archived candidate not adopted; retain eac89691a0141b7fd3408b77e3d01384ab477f59. |
| experimental-ammonia-speciation | 7 / 46 | #140 integrated release, experimental validation doc present; #152 synthetic ablation. Keep source d0013f1f629b7abf0a16aef4876ee9a1ca2a2d46 for residual scientific review; no production promotion by branch name alone. |
| feat/global-gate-zero-20261003 | 2 / 95 | Historical governance, #78 and subsequent governance supersede; no restoration of obsolete controls. |
| feat/public-showcase-2026-11-18 | 4 / 79 | #105/#106 current walkthrough; archive old launch kit at 4053d7d0b4467ab99b7a2786a0ce8c15ed203956. |
| feature/cross-project-contracts | 0 / 164 | Already ancestor. |
| feature/thermal-forecast-ui | 0 / 145 | Already ancestor. |
| gh-pages | 1 / 169 | Separate publishing branch; do not merge generated site into main or delete without Pages verification. |
| quality/cleanup-pass | 6 / 105 | #96 incorporates privacy/readability direction; residual UI and PWA deltas not individually qualified; preserve 9d0d9330cfe6c0bcd47598d410444a1d6b0d585f. |
| release/qualified-thermal-dependencies-20261204 | 4 / 40 | Thermal source and test blobs identical to baseline (4ae72a79c6a3046c5ae67a350f97669686c2723d and a8e81423fd722746fea7c7df09bb89169bc879c9); keep newer qualified dependencies. |
| release/testflight-readiness-2026-08-26 | 4 / 171 | Historical mobile release candidate; retain 62ed759cdfb4ab115cea2ee6572105267c734f18. Account-bound TestFlight release unverified. |
| research/fishes-mdpi-radar | 6 / 183 | Canonical research/ directory and #11 supersede old location. Historical detailed research preserved at ab24deb0237b8ee1e941ada705e14771a692e56c; do not claim experimental validation. |
| source-maturity-nitrogen-validation | 2 / 46 | Audit document present; #140, #124, #126, #127 cover related implementation. Preserve ca1a5c0574ec23763c5ee0e320875e48e1bd25d1 pending any residual behavioral equivalence review. |

## Historical references
All source histories are public in this repository. For durable historical inspection use the commit URLs rather than a mutable branch name. No historical proposal is current authority. The production branch, current capability registry, tested commits and research evidence remain separate.

## Remaining verification
Run current required CI on the reconciliation PR. Test the firmware monitor's ResolveToolsOnly path on Windows with the Arduino toolchain before physical commissioning. Review residual ammonia, nitrogen, PWA and TestFlight differences before deletion; keep gh-pages until publication dependency is verified. Eight ancestor-only branch refs may be removed if not required by a publishing or recovery workflow. Do not force-push main. 
