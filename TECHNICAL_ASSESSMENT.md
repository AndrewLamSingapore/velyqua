# Technical assessment and independent reproduction

Prepared 2026-12-09. AI-assisted source inspection; no fresh execution or independent interview certified.

## Technical description and architecture
Manual-first aquarium records, freshness-aware decision rules, water-change estimates, optional authenticated synchronization. Synthetic lab calls owning care rules without network or owner records. Inspect [synthetic tests](src/product/syntheticAquarium.test.ts), [domain](src/domain), [architecture decisions](docs/ARCHITECTURE_DECISIONS.md), and [setup](SETUP_SIMPLE.md).

## Reproduction
Clone into a disposable checkout; record commit, OS, Node version, dependency lockfile and actual results.
```sh
npm ci
npx vitest run src/product/syntheticAquarium.test.ts
npm run verify
```
Expected states: baseline all_clear; missing and stale more_information_needed; nitrite and nitrate needs_attention. Baseline nitrate 30, replacement 5, change 25% yields 23.8 rounded; zero change gives 30; 50% with replacement 60 gives 45. Derive weighted average, test invalid percentages and check network spy remains unused. Alter a returned fixture and verify subsequent calls are unaffected. Use only fictional data, never actual aquarium intervention or owner data.

## Technical interview
1. Why does stale or missing evidence not imply safety?
2. Derive C_after = (1-f)C_before + f C_replacement and explain assumptions.
3. How are synthetic records isolated between runs?
4. Distinguish guest-local records from authenticated synchronization.

Require a live source walkthrough and isolated test modification. Score each answer 0 unsupported, 1 partial, 2 accurate and evidenced; separately record live exercise pass/fail/not attempted.

## Evidence boundary
Fictional freshwater values are not clinical thresholds, validated sensing, disease diagnosis or intervention advice. Reconstruction provenance remains separate. [CI history](https://github.com/AndrewLamSingapore/velyqua/actions) must be tied to tested revision. Reviewer record: reviewer/independence, commit/environment, commands and actual results, artifacts, discrepancies, interview score and candidate's personal versus AI-assisted contribution: all not yet assessed.
