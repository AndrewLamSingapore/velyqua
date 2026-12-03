> Portfolio status: [STATUS.md](https://github.com/AndrewLamSingapore/orqevia/blob/main/STATUS.md) is the sole portfolio status reference. Each product owns its source, configuration, contracts and domain records. The [operational manifest](https://github.com/AndrewLamSingapore/orqevia/blob/main/governance/operational-manifest.json) provides dated ORQEVIA component and observation references; it does not establish deployment status.

# Historical PRIME Owner Bridge — Retired Experiment Discovery

The former owner experiment-discovery bridge is retired: the client does not initiate it, and `/api/prime-experiments` permanently returns HTTP 410. The historical contract below is retained as migration evidence. The old `/api/prime-events` endpoint also returns HTTP 410 after authentication; both predecessor PRIME routes are retired. Existing local outbox records are preserved. A future ORQEVIA-specific delivery contract requires independent design and acceptance before activation.

Historically, VELYQUA invoked its ordered experiment outbox through an authenticated server-side owner bridge.

- The app sends its existing Supabase owner session to the same-origin bridge.
- The bridge verifies that session and requires the configured `VELYQUA_OWNER_USER_ID`.
- Only the server runtime holds `PRIME_BASE_URL` and `PRIME_INTEGRATION_TOKEN`.
- The bridge accepts only experiment lifecycle and observation events; it has no command or actuation route.
- Every payload is decoded and revalidated before transmission.
- Events are delivered serially in outbox order.
- Only a matching PRIME acknowledgement removes an operation.
- The first failure is recorded and stops the batch so later evidence cannot overtake it.
- HTTPS is mandatory except on loopback.

Required Vercel server environment:

- `PRIME_BASE_URL`: PRIME's restricted Cloudflare Tunnel hostname.
- `PRIME_INTEGRATION_TOKEN`: shared only with the owner-controlled PRIME runtime.
- `VELYQUA_OWNER_USER_ID`: exact Supabase user UUID permitted to use the bridge.
- `VELYQUA_ALLOWED_ORIGIN=https://velyqua.vercel.app`.

The only public app variable is `EXPO_PUBLIC_VELYQUA_BRIDGE_URL=https://velyqua.vercel.app`. Never place the PRIME token in an `EXPO_PUBLIC_*` variable.

The app also pulls authenticated PRIME ExperimentSpecs through the bridge. PRIME verification remains advisory: a newly discovered experiment is persisted as `awaiting_owner_approval`, and no owner approval is inferred.

Transport carries observation evidence only; it cannot dose, switch equipment, medicate, diagnose or control livestock care.
