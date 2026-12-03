> Portfolio status: [STATUS.md](https://github.com/AndrewLamSingapore/orqevia/blob/main/STATUS.md) is the sole portfolio status reference. Each product owns its source, configuration, contracts and domain records. The [operational manifest](https://github.com/AndrewLamSingapore/orqevia/blob/main/governance/operational-manifest.json) provides dated ORQEVIA component and observation references; it does not establish deployment status.

# Shared Design Language v1 — VELYQUA Cloud Conformance

This repository implements Shared Design Language v1 independently. It has no runtime dependency on ORQEVIA (the successor to retired JARVIS), The Portal, or Living Worlds.

## Commercial boundary

VELYQUA Cloud owns its code, deployment, secrets, tenant data, audit records, policy/trust state, device identities, and operational telemetry. Neither retired JARVIS nor its ORQEVIA successor is required for VELYQUA Cloud to build, deploy, operate, upgrade, or transfer.

## Stable Spine contract

Every consequential proposed action must:
1. be represented as an Action Envelope v1 with tenant and actor identity;
2. be classified before execution;
3. resolve to AUTO, BOUNDED_AUTO, GATED, or PROHIBITED;
4. obey platform hard-safety rules before tenant policy or trust is considered;
5. execute only through an authorized connector/device path;
6. distinguish command acceptance, execution verification, and observed outcome;
7. append liability-grade audit evidence keyed by correlation ID;
8. never let the VELYQUA Reasoner self-authorize or mutate trust directly.

## Reasoning isolation

The VELYQUA Reasoner is narrow and domain-specific. It consumes tenant-scoped aquarium context, operational history, domain rules, and digital-twin outputs, and returns a recommendation, proposed Action Envelope, or abstention.

## Data separation

Raw telemetry remains operational time-series data. Only meaningful anomalies, interventions, decisions, and durable conclusions may be promoted to reasoning memory by an explicit write policy.

## Trust and physical autonomy

Trust is action-specific evidence consumed by policy. Physical autonomy is always bounded by hard parameter, frequency, cumulative, device-health, and safety-interlock limits. Some action types may be permanently non-graduatable.

## Version

Implemented contract target: `SDL 1.0`.
