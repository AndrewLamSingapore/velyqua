[![VELYQUA — Observe subtle change. Ask better questions.](docs/repository-banner.svg)](https://velyqua.vercel.app/)

<p align="center">
  <img src="assets/icon.svg" width="180" alt="VELYQUA 维澜 logo">
</p>

<h1 align="center">VELYQUA</h1>

<h3 align="center">维澜</h3>

> **洞察微澜，守护水境。**
> *Detect subtle change. Safeguard the water environment.*
> 简体中文：[README.zh-CN.md](README.zh-CN.md)

## First-time visitor

VELYQUA helps aquarium keepers record water tests and observations, track care history and review explainable care guidance. For example, a keeper can record a measurement and see how missing or stale evidence affects confidence.

[Open the aquarium app](https://velyqua.vercel.app/) · [Product introduction](https://velyqua-website.vercel.app/) · [Local decision lab](#local-synthetic-decision-laboratory)

**What is established:** Manual records and care logic are the present scope; physical sensing, disease diagnosis and commercial validation are not established. See the reconstruction provenance below.

[Browse the complete portfolio](https://github.com/AndrewLamSingapore#selected-projects).


> **Reconstruction provenance:** `main` contains the clean-room 0.6 capability reconstruction created from `main@8ed08da`. It is not a recovery of the unavailable historical checkpoint `9c224ec`, and it does not close any external release gate. See [`RECONSTRUCTION_NOTICE.md`](RECONSTRUCTION_NOTICE.md).

## Public verification pathway

[Portfolio public Trust Centre](https://authority-engine-app.vercel.app/about#trust) · [Dated public browser audit history](https://github.com/AndrewLamSingapore/authority-engine/actions/workflows/live-public-browser-evidence.yml) · [Ecosystem evidence profile](https://github.com/AndrewLamSingapore).

Authority Engine's live browser evidence pipeline captures its public production surface using Chromium and WebKit. Its permanent navigation and recurring checks are tracked in [PR #181](https://github.com/AndrewLamSingapore/authority-engine/pull/181). These links are a shared discovery pathway, not a claim that this repository's latest deployed revision was tested by that pipeline. Inspect the owning project's source, current CI and deployment separately. No private data, runtime authority or product ownership is transferred.

## How it works — public engine and evidence

**Manual-first aquarium intelligence — local records, explainable care rules, sync and water-change estimates; sensing and AI research.**

**Decision/data flow:** Manual observations → validation and freshness checks → care-state rules and estimates → local record and outbox → optional authenticated sync → keeper review.

**Inspect the implementation:** [Domain logic](src/domain), [storage](src/storage), [sync](src/sync), [capability registry](src/os), [architecture decisions](docs/ARCHITECTURE_DECISIONS.md), [setup](SETUP_SIMPLE.md).

**Reproduce and understand the limits:** Follow the owning setup and test commands using disposable records. Missing or stale measurements lower confidence. Freshwater only; no disease diagnosis or validated physical sensing. Guest web records are device-local by default.

[Public CI history](https://github.com/AndrewLamSingapore/velyqua/actions). Source, automated checks, live deployment and independently verified outcomes are separate. Public logic is inspectable; private records, credentials and runtime contents remain protected. AI-assisted development is not a claim of unaided authorship.

## Intelligence for Living Water

Software-first, hardware-agnostic water intelligence, beginning with aquariums. Manual tests, sensors, APIs and human observations feed a common observation model. The ESP32 is an R&D reference node, not a required proprietary device.

[**Explore the product website**](https://velyqua-website.vercel.app/) · [**Open the aquarium app**](https://velyqua.vercel.app/) · [**Architecture decisions**](docs/ARCHITECTURE_DECISIONS.md) · [**Discuss this project**](https://authority-engine-app.vercel.app/contact?source=velyqua) · [**Meet Andrew Lam**](https://authority-engine-app.vercel.app/about)

The [product website source](https://github.com/AndrewLamSingapore/velyqua-website) owns the cinematic introduction and shared visual tokens. This repository owns aquarium records, accounts, sync and product logic. Both belong to one VELYQUA experience.

## Explore the public experience

**[Launch the VELYQUA web app →](https://velyqua.vercel.app/)**

The responsive public web experience includes a **four-stage, interactive aquarium-care walkthrough** for guest visitors:

**Observe → Compare → Respond → Learn**

Visitors can move through a fictional keeper scenario, examine illustrative dissolved-oxygen and fish-zone observations, test how the explanation changes when oxygen measurement is unavailable, and consider how a human-led care decision should be documented and followed up. The walkthrough works on mobile browsers and is deliberately separate from the visitor's actual aquarium records.

**Important evidence boundary:** The example values (including 7.2 mg/L dissolved oxygen and 9% surface occupancy) are **synthetic educational figures**, not live readings, species-specific safety thresholds, diagnoses, or proof of improved animal welfare. The walkthrough does **not** operate sensors, activate cameras, infer individual-animal health, or control aquarium equipment.

**Currently available:** aquarium records, manual water tests, observations and care history. **Research direction, not shipped:** camera-derived behaviour, individual-animal intelligence and intervention-outcome inference. See the [animal–environment research protocol](docs/ANIMAL_ENVIRONMENT_INTELLIGENCE.md).

**Public access:** The default web build opens directly in device-local guest mode and does not initialize sign-in or cloud synchronization. Private account and synchronization workflows exist in native builds and in web builds explicitly configured with `EXPO_PUBLIC_PUBLIC_ACCESS_MODE=false` and valid cloud configuration. Do not confuse guest-device storage with cloud-backed accounts; guest records are not automatically migrated into a private account. Verify the deployed configuration and account flows separately before claiming authenticated web availability.

[Try the interactive walkthrough](https://velyqua.vercel.app/) · [Read the source implementation](src/product/PublicProofExperience.tsx) · [Report feedback](https://github.com/AndrewLamSingapore/velyqua/issues)

---

## Local synthetic decision laboratory

The public walkthrough includes a separate synthetic freshwater decision lab. Choose complete, missing, stale or elevated fictional readings and vary hypothetical replacement-water nitrate and water-change percentage. The lab calls the owning `evaluateTank` and `previewWaterChange` functions directly, with no model, external API or owner record access. The calculation is not a safety assessment or a recommendation to change water. No fictional values are stored. Reproduce with `npx vitest run src/product/syntheticAquarium.test.ts`; the normal test suite includes this regression. Source and production browser acceptance remain separate.

## Animal–environment intelligence · research direction

**Observe subtle change. Understand the environment. Support better care decisions.**

VELYQUA's long-term research thesis is to connect an animal's changing environment, observed biological/behavioural signals, keeper interventions and subsequent outcomes — not merely display sensor readings. The existing manual-first app records aquarium context, observations and care history; synchronized camera-based behaviour analysis, individual identification and welfare-outcome inference are **proposed experiments, not shipped or validated features**.

A candidate pilot would compare timestamped group-level fish-zone observations with water measurements and keeper records, explicitly flagging blocked video, stale sensors and confounding care events. Simulated classroom charts are illustrative, not real tank evidence or proof of improved welfare. Human keepers retain responsibility for investigation and care; automatic equipment control and disease diagnosis remain outside current scope.

[Read the evidence-gated research direction](docs/ANIMAL_ENVIRONMENT_INTELLIGENCE.md) · [Prototype V0 strategy](docs/PROTOTYPE_V0_EXPERIMENTAL_STRATEGY.md) · [Architecture decisions](docs/ARCHITECTURE_DECISIONS.md)

---

## Start here

| You want to… | Go to |
| --- | --- |
| Explore the prototype | [Interactive public walkthrough](#explore-the-public-experience), [public web app](https://velyqua.vercel.app/) and [what works now](#what-works-now) |
| Run the source | [Simple setup](SETUP_SIMPLE.md) and [capability map](VELYQUA_OS.md) |
| Check the boundaries | [Reconstruction provenance](RECONSTRUCTION_NOTICE.md), [privacy](PRIVACY.md) and [contributing](CONTRIBUTING.md) |

[Report a bug](https://github.com/AndrewLamSingapore/velyqua/issues) · [Ask a question](https://github.com/AndrewLamSingapore/velyqua/discussions) · [Wiki](https://github.com/AndrewLamSingapore/velyqua/wiki)

[Browse the project and source directory](https://github.com/AndrewLamSingapore/AndrewLamSingapore#selected-work) · [About Andrew](https://authority-engine-app.vercel.app/about)

## Connected work

[**Explore ORQEVIA**](https://authority-engine-app.vercel.app/orqevia) · [**Meet Andrew**](https://authority-engine-app.vercel.app/about) · [**Start a conversation**](https://authority-engine-app.vercel.app/contact?source=velyqua&intent=collaboration)

ORQEVIA’s public walkthrough connects this project to Andrew’s wider work. Public navigation and enquiries do not merge accounts, data or runtime authority. Each product owns its source and domain records. Current operation requires its own deployment and runtime evidence; this README describes source capabilities.

### Existing prototype

**Source package: 0.4.0 · Responsive web and mobile source · Freshwater · Manual-first**

VELYQUA is built around one question:

> **Can inexpensive continuous signals detect developing aquarium risk earlier or more meaningfully than periodic testing alone?**
**Status:** Observation Contract v1 remains design-frozen. Gate 1 acquisition-integrity groundwork has reference-vector tests; complete validator acceptance and aquatic sensor suitability remain unverified. The responsive web prototype is public. Expo mobile source and iOS export checks exist; an App Store or TestFlight release is not asserted. See [implementation evidence](docs/observation-implementation-status.md) and [commissioning record](docs/ESP32_S3_COMMISSIONING_20260915.md).

---

## North Star

> **Build the cheapest experimental instrument capable of testing whether sensor fusion predicts aquarium risk better than periodic testing alone.**

Prototype V0 begins with inexpensive continuous:

- temperature
- pH
- conductivity / TDS

These signals are intended to be studied alongside periodic/reference chemistry, care events and time-aware relationships.

Continuous ammonia hardware is deliberately deferred unless evidence shows it is necessary to test the hypothesis.

**Evidence maturity:** product = **E2 working prototype** · physical hypothesis = **E0/E1 experimental design until real observations accumulate**.

---

## What works now

### Identity, privacy and ownership
- Email/password accounts with email confirmation and password-reset requests
- Native iOS/Android sessions use encrypted, chunked Expo SecureStore; web sessions persist through unencrypted AsyncStorage-backed browser storage (see [Privacy Policy](PRIVACY.md))
- Private cloud tank records protected by Supabase Row Level Security
- Permanent in-app account deletion through a server-side Edge Function
- Owner-controlled JSON export

### Local-first reliability
- Water tests are committed to an account-scoped Expo SQLite record and deterministic sync outbox before any network request begins
- Interrupted record/outbox writes roll back together rather than acknowledging a partial save
- Known earlier AsyncStorage records are imported without deleting the source; malformed sources fail closed
- Automatic retry when connectivity returns or the app becomes active
- Deterministic merging of independent offline logs from two devices
- Realtime change notification between signed-in devices

### Aquarium intelligence surface
- **Aqua Now** with transparent `All clear`, `Needs attention` and `More information needed` states
- **Quick Update** for manual tests, observations and care actions
- **Tank Memory** for water and care history
- Capture for GH, KH, TDS, conductivity, dissolved oxygen and planted-tank nutrients
- First-class records for livestock, plants, equipment, photos and care tasks
- **Try a Change** with a transparent water-change estimate and no-action baseline
- Singapore Freshwater Library seed records
- Private tank-context builder for the future tank-aware Aqua Guide

### Engineering and release foundation
- Automated decision-engine and sync-merge tests
- GitHub Actions quality checks
- EAS production configuration for TestFlight
- Original app icon and launch artwork
- Governed VELYQUA OS capability registry

---

## Safety boundaries

VELYQUA is designed to become less confident when the evidence becomes weaker.

- It does **not** diagnose disease.
- Photographs are not treated as laboratory measurements.
- Simulations are labelled as estimates and never become real tank records.
- Missing or stale critical data lowers confidence instead of producing false reassurance.
- No Supabase service-role credential is shipped inside the app.
- The product remains freshwater-only and manual-first at this stage.
- Fish Passports and ownership-transfer features are outside the current product.

---

## VELYQUA OS

The product uses a governed operating-system model. Every registered capability has a stable identifier, owner benefit, delivery state and dependencies. Working capabilities also require implementation evidence and a customer route.

Delivery states have strict meanings:

| State | Meaning |
|---|---|
| **Working** | Implemented, routed and testable in the current app |
| **Foundation** | Data contract or safety boundary exists; full customer workflow does not |
| **Planned** | Accepted into the sequence; not exposed as a finished screen |
| **Deferred** | Intentionally held for validation or a later stage |

The app does not expose unfinished roadmap pages as finished customer capability.

Source of truth: `src/os/capabilities.ts`  
Human-readable matrix: [`VELYQUA_OS.md`](VELYQUA_OS.md)

---

## Architecture

```text
Owner action
    ↓
Account-scoped local record — saved first
    ↓
Transactional deterministic sync outbox
    ↓
Connectivity-aware sync worker
    ↓
Supabase Auth + tank_documents
    ↓
RLS: auth.uid() = user_id
```

Cloud conflict handling preserves independently added water and care logs from multiple devices. When the same log ID is edited twice, the version with the newest explicit update timestamp wins and the merged record becomes the next revision.

### Source map

- `App.tsx` — session gate and digital-twin experience
- `src/auth` — sign-in, account controls and platform-specific session storage (native SecureStore; web AsyncStorage)
- `src/cloud` — Supabase client configuration
- `src/storage` — account-scoped SQLite records, deterministic outbox and non-destructive legacy import
- `src/sync` — upload, download, retry and deterministic merge logic
- `src/domain` — tank types, rules and transparent estimates
- `src/os` — capability registry and tank-context contract
- `supabase/migrations` — database, indexes and owner-only RLS policies
- `supabase/functions/delete-account` — secure account deletion
- `eas.json` — iOS build profiles

---

## Product governance

The public product baseline is reviewable Markdown:

- [Documentation map](docs/README.md)
- [Product Constitution](docs/PRODUCT_CONSTITUTION.md)
- [MVP Requirements](docs/MVP_REQUIREMENTS.md)
- [Architecture Decisions](docs/ARCHITECTURE_DECISIONS.md)
- [Roadmap and Release Gates](docs/ROADMAP_AND_RELEASE_GATES.md)
- [Decision Log](docs/DECISION_LOG.md)
- [Clean-Room and Source Policy](docs/CLEAN_ROOM_AND_SOURCES.md)
- [Ecosystem Reality Map](docs/ECOSYSTEM_REALITY_MAP.md)
- [Research Intelligence](research/README.md) — Fishes/MDPI radar, OceanStar radar, opportunity matrix and market gaps

Intent does not equal implementation. Current delivery status is governed by `src/os/capabilities.ts`, implementation evidence and automated tests.

---

## Run locally

```bash
cp .env.example .env
# Add Supabase Project URL and Publishable key
npm install
npm run verify
npx expo start
```

For the complete Supabase and TestFlight route, follow [`SETUP_SIMPLE.md`](SETUP_SIMPLE.md).

Before release, run `npm run release:check`, use the [App Store checklist](APP_STORE_RELEASE.md), and review [privacy](PRIVACY.md) and [security](SECURITY.md).

---

## Source capability and release evidence

`package.json` is the source-package version authority. The current app includes **working software and governed product foundations**; version numbers do not establish physical validation or commercial release.

It does not claim that every registered capability or P0 requirement is built. It does not claim that the physical early-warning hypothesis has been proven. And code alone cannot place a build in TestFlight: Supabase, Apple Developer, App Store Connect and Expo/EAS account-bound steps must be completed by the owner.

That distinction is part of the project:

> **Build in public. Label reality correctly. Let evidence upgrade the claim.**

---

VELYQUA is the flagship BUILD project in [Andrew Lam's operations-intelligence portfolio](https://github.com/AndrewLamSingapore).

<!-- Vercel Git integration verification: 2026-08-27 -->


## Status and evidence

> Current ORQEVIA source: [ORQEVIA-CURRENT-STATE.md](https://github.com/AndrewLamSingapore/orqevia/blob/main/ORQEVIA-CURRENT-STATE.md), reached through the portfolio pointer [STATUS.md](https://github.com/AndrewLamSingapore/orqevia/blob/main/STATUS.md). Each product owns its source, configuration, contracts and domain records. The [operational manifest](https://github.com/AndrewLamSingapore/orqevia/blob/main/governance/operational-manifest.json) is a dated historical reference. Source, CI, deployment and runtime acceptance are separate evidence.

## Campaign visual

Repository advertising creative, generated through the bounded Higgsfield
campaign (batch 2026-10-22, zero retries, under the US$0.03 cap):

![VELYQUA campaign visual](https://github.com/AndrewLamSingapore/velyqua/blob/aa337b644878d489cca5a1fea99a403a1c8088b3/docs/ads/ad-1600x900.png?raw=true)

## Cinematic experience standard

[Shared Authority cinematic design standard](https://github.com/AndrewLamSingapore/authority-engine/blob/main/docs/CINEMATIC-STANDARD.md) · [Cinematic showcase source](https://github.com/AndrewLamSingapore/authority-engine/blob/main/src/pages/CinematicShowcase.jsx).

The aquarium application remains task-first: water tests, observations, care history and the labelled educational walkthrough. The [marketing website](https://velyqua-website.vercel.app/) owns cinematic storytelling. Use prepared educational illustrations with clear labels, never as a substitute for observed water or animal data. Keep mobile controls, readable measurements and record persistence ahead of visual effects.

<!-- portfolio-cinematic-alignment-20261202 -->
## The wider journey — from experience to possibility

Living-water observations and care records; pilot research is distinct from validated outcomes. This is one chapter in Andrew Lam's wider work connecting operations experience, applied AI, scientific curiosity and ongoing cloud engineering learning.

[Follow the cinematic journey](https://authority-engine-app.vercel.app/cinematic) · [Inspect operating evidence](https://authority-engine-app.vercel.app/evidence) · [Explore the complete GitHub portfolio](https://github.com/AndrewLamSingapore) · [Connect on LinkedIn](https://www.linkedin.com/in/lam-teck-sing-andrew-79886719/)

Sky Tablet's Project Genesis and Authority Engine's updated cinematic journey have been merged in source; deployment and independent acceptance remain separate. Each product retains ownership of its source, data, runtime and release gates. No new private integration, commercial availability or verified outcome is implied by this narrative alignment.
<!-- /portfolio-cinematic-alignment-20261202 -->

## 维澜中文决策实验 · Chinese synthetic aquarium lab

The existing local teaching lab offers Chinese/English controls, readings, decision explanations and limitations. Reviewed translations are bound to actual rule outputs; changed reasons retain the original text pending review. No thresholds, real tank data, device control, AI calls or care policy are changed. Full product localization and manual device acceptance are separate.

## Portable synthetic decision laboratory / 独立 Python 水族教学实验

```sh
python -I -S scripts/portable-aquarium.py --scenario baseline --percentage 25 --source-nitrate 5
npm test
```

Python 3.10+ standard library only. The portable tool accepts the same five fictional scenarios as the browser laboratory: baseline, missing nitrite, stale nitrite, positive nitrite and elevated nitrate. The regression compares the complete recommendation object and nitrate mixing preview against the owning TypeScript implementation across all five scenarios and seven parameter pairs. Only the synthetic rule projection is reproduced, not the complete decision engine for real tank records. The application rejects unknown scenarios and unbounded values. It accepts no real animal records, sensor measurements, hardware commands or credentials, and does not store inputs. The arithmetic preview is not a biological forecast or an instruction to change water in an actual tank. Node is needed only for the parity tests, not Python execution. Actual runtime and device acceptance remain separate.

中文：仅支持五种虚构教学情景，独立计算硝酸盐混合估计并复现原实验规则输出。不联网、不调用模型、不控制设备、不适用于真实鱼缸。完整照护规则仍由原应用负责。
