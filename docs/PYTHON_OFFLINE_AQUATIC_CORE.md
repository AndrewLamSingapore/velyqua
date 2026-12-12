# Python-owned offline aquatic laboratory

From the repository root, Python 3.10+ standard library only:

```sh
python -m aquatic_core < request.json
```

Example fictional teaching request:

```json
{"synthetic_only":true,"operation":"teaching","scenario":"baseline","percentage":25,"source_nitrate":10}
```

The preview operation accepts a bounded, explicitly synthetic fixture with canonical UTC timestamps. Conflicting, missing or unusable nitrate readings return null. The existing portable script retains its previous command-line contract and calls the same Python implementation.

The package provides no real aquarium recommendation, biological prediction, equipment control, data persistence, network access or external model. The existing TypeScript engine continues to own real-record assessment. The explicit synthetic-only label is a contract for test callers, not a mechanism for detecting whether supplied records are fictional. Do not submit personal or real aquarium records.

Verification: existing 35 teaching and 40 water-change differential fixtures, existing invalid-input cases, and new Python CLI tests. Hosted integration and physical validation require separate qualification.
