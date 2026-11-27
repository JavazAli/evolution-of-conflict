# Validation evidence

Date: 2026-11-28 (Asia/Tehran).

## Network access limitation observed after deployment

The user tested without a VPN. Neon Console displayed “Access Blocked in Your Region”
(page heading Access Blocked), and the actual classroom frontend failed to reach its
Neon API. A server-side authenticated check confirmed the main classroom registration
and synthetic test records still existed. This is an observed regional access failure,
not evidence that records were deleted. Successful load tests below demonstrate backend
capacity only; they do not make direct Neon access suitable for a VPN-free class in Iran.
A replacement hosting route must be tested from the classroom network before declaring
that requirement met. The instructor UI now distinguishes unavailable data from an empty
roster and retains an already-rendered roster on refresh errors. It does not provide an
offline registration backend or bypass the regional restriction.

Production backend: Neon Function classroom, project chicken game, branch production.
GitHub Pages keeps the existing game and classroom session URL. Private identity stays
in PostgreSQL; no database password or deployment key enters the frontend.

## Measured Neon endpoint

The [raw report](validation/neon-load-tests-20261128.json) preserves all four real HTTP
profiles against the deployed endpoint. Each creates a synthetic testOnly session;
none adds a participant to the main classroom.

| Profile | Confirmed | Records | Duplicates / lost | Median | p95 | Max | Result |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 50 arrivals / 60 s | 50 / 50 | 50 | 0 / 0 | 38.6 ms | 124.2 ms | 3.42 s | Passed |
| 100 arrivals / 30 s | 100 / 100 | 100 | 0 / 0 | 37.7 ms | 75.5 ms | 189.3 ms | Passed |
| 100-person burst, 0–5 s jitter | 100 / 100 | 100 | 0 / 0 | 48.0 ms | 4.65 s | 5.07 s | Passed |
| Close during 100 arrivals / 3 s | 43 accepted, 57 closed | 43 | 0 / 0 | 32.9 ms | 73.6 ms | 81.3 ms | Passed |

All profiles had zero automatic retries, HTTP errors, network errors and unresolved
registrations. Cross-browser reuse of someone else's request key was rejected. Replay
after discarding a successful response retained the receipt. Same-browser requests with
different keys retained the original participant. In the close race, the immutable
snapshot contained exactly the 43 committed registrations; 57 later arrivals were
correctly rejected with LOCKED.

These measurements are from the execution environment to the real endpoint, excluding
initial scheduling/jitter. They do not measure phone or Iranian network latency, and
are not a guarantee under every network or provider condition. The burst includes cold
connection cost and is slower than the paced profile. The population cap of 100 is
also enforced in PostgreSQL, independently of these throughput measurements.

## Automated checks

- 28 root unit tests passed in Node 24.22.3: seeded strategies, evolution, analysis,
  identity normalization, QR, durable 90-second recovery and archived Sheets behavior.
- Nine Neon integration tests passed against the actual SQL schema in PGlite: signed
  instructor authorization, privacy, Persian digits, receipt replay, uniqueness,
  teacher reset, capacity, immutable snapshot, publish binding, CORS and body limits.
  PGlite serializes local calls; the HTTP profiles above supply concurrency evidence.
- Function source bundled for Node 24. Neon Console reports Completed; its public
  service and actual database session endpoints respond successfully.
- Four browser E2E journeys passed again in migration CI run 46071194719: mobile registration,
  refresh / second tab, instructor stages, projection and continuous playback. These
  use explicit demo mode. The same run passed the 28 root tests, nine Neon SQL/API tests,
  built the static app and deployed Pages successfully. Real browser checks are below.

## Deployed browser integration

The actual GitHub Pages site uses the Neon invocation URL. Protected instructor login
and a private 50-person synthetic lobby loaded successfully with the existing password.
A new browser registration accepted Persian nine-digit input, returned a Neon receipt,
restored that exact receipt after refresh, and synchronized a second already-open tab.
The private roster showed exactly one extra participant. The instructor removed that
registration and the student reset check restored the form; the roster returned to 50.
An anonymous participant-list request returned UNAUTHORIZED. These checks used the
50-person test session after its recorded load test; the additional browser record was
soft-reset so the active load-test count is again 50. The main classroom remains empty. The instructor then locked the 50-person synthetic
lobby, published a tournament successfully, and the public live page reconstructed
all 50 avatars and the scored leaderboard from Neon results.

## Archived Sheets failure

The [original raw report](validation/deployed-load-tests-20261128.json) is retained.

| Profile | Confirmed paths | Authoritative records | Duplicates | Median | p95 | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Sheets v1, 50 / 60 s | 50 / 50 | 50 | 0 | 4.63 s | 56.68 s | Eventual registration |
| Sheets v1, 100 / 30 s | 92 / 100 | 94 | 0 | 47.57 s | 121.69 s | Failed target |
| Sheets v2, 100 / 30 s | 78 / 100 | 79 | 0 | 31.19 s | 85.35 s | Failed target |

The old harness sometimes marked an initial confirmation unresolved when an extra
replay failed. This explains the extra authoritative rows. Optimized Sheets still had
22 unresolved paths and one replay failure, despite 200 ms locks and a durable
90-second budget. It was stopped and superseded by Neon, not described as ready.
The old Sheet remains private and archived; no synthetic baseline rows were migrated.
