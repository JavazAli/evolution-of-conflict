# Validation evidence

Date: 2026-11-27.

- Actual engine/backend-code/identity/QR unit run: **21 passed, 0 failed** in Node 24.22.3, before final packaging. See repository CI for the final source revision.
- The backend tests execute Code.gs itself with a fake spreadsheet, PropertiesService, LockService, cache and cryptographic utilities. This verifies application invariants, not real Google concurrency or quota behavior.
- Canonical H/D complete round-robin population trace verified: 10 → 15 → 20 → 25 → 30 → 25 → 30 → 25.
- Browser E2E implementation covers mobile registration, cross-tab receipt recovery, instructor demo, elimination/cloning/history and public charts. Execution status will be recorded by CI; no local execution is claimed here.
- Real deployed browser-to-Apps-Script integration: **pending Google authorization and web-app deployment**.
- Real endpoint 50/60s, 100/30s, burst and lock-race load tests: **pending**. No measured success rate or latency is claimed.
- Designed capacity: 50 normal classroom participants, maximum 100 active registrations per session. This is not a measured capacity guarantee.
- Visual review of the deployed Pages site: pending first deployment.
