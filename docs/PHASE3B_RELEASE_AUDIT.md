# Phase 3B — application release audit

## 2026-12-02 evidence snapshot

This is a scoped repository review, not a full security audit, runtime acceptance test, or change to the canonical portfolio status.

- Website: production deployment of website PR #21 reported READY by Vercel.
- Application: production deployment of PR #136, commit `dbcc0a1c5d0f724bee4810e10bee71eda0fad494`, reported READY by Vercel. Build readiness does not establish end-to-end correctness.
- The public proof walkthrough is synthetic and isolated from owner records. The missing-evidence branch is an educational scenario, not measured oxygen or verified fish behaviour.
- `App.tsx` defaults the web build to a device-local guest account. Authenticated web requires an explicit non-guest build configuration. Native/private-account functionality is not proof that the public website enables sign-in.
- The app documents a clean-room reconstruction, not recovery of the unavailable original checkpoint. Preserve provenance.

## Next acceptance gates

| Gate | Evidence required | State |
| --- | --- | --- |
| Public experience | Typecheck, repository tests, web build, narrow/wide viewport walkthrough, keyboard and screen-reader checks; synthetic values never enter records | Pending new revision verification |
| Owner records | Dedicated test accounts and disposable fixtures only: offline save/restart, reconnection, two-device merge, cross-account negative tests, export and deletion | Pending runtime evidence |
| Backend | Read-only configuration inventory followed by isolated-environment RLS, monitoring and restoration tests | Pending |
| Concern triage | Issue #1 acceptance cases, deterministic rules, provenance and qualified aquatic-safety review | Open |
| Physical sensing | Issue #3 bench calibration, aquatic suitability, complete frozen observation flags and indeterminate reasons, durable replay and prospective fusion evaluation | Open |
| Native release | Real iPhone acceptance, identity transition, owner-controlled Expo/Apple services and applicable review material | Pending |
| Dependencies and security | Current dependency audit, supported remediation, threat review and verified CI outputs | Pending |

Do not weaken rules, fabricate evidence, delete production records, change authentication mode, modify migrations, or promote an untested revision to close a gate. The prior production build is the rollback candidate. The scientific maturity remains an experimental research question until measured results justify changing it.
