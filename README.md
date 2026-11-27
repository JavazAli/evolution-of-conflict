# تکامل تعارض · The Evolution of Conflict

An original Persian, RTL classroom evolutionary game based on repeated Hawk–Dove / Chicken. Vanilla ES modules, static GitHub Pages frontend, Neon Function API and private Neon PostgreSQL storage. No student accounts, passwords, Google login or invitation codes.

Students enter a full name and a **nine-digit student number** for lightweight format validation, then a public nickname and one of seven strategies. Persian and Arabic numerals are normalized. This does not verify against a university roster or establish identity. Only nicknames and gameplay are public. The browser restriction is intentionally bypassable using incognito, cleared storage, a different browser or device.

## Current access limitation

Direct Neon access failed on the user's Iranian connection without a VPN: Neon Console
showed a regional block and the game API was unreachable. Database records were still
present in an authenticated server-side check. Capacity tests passed, but this deployment
is **not ready for a VPN-free classroom on that network**. A replacement hosting route
needs testing from the classroom connection. See [validation](docs/VALIDATION.md).

## Interactive two-part demo

Open [/demo/](https://javazali.github.io/evolution-of-conflict/demo/). It runs entirely
in the browser and never calls a registration API. The instructor/public demo buttons
and their explicit demo URLs now open this focused experience.

1. **Match without elimination:** default 30 rounds, adjustable from 1 to 30. Every pair
   plays once per displayed round; the full ranking and strategy score chart update with
   exact cumulative totals. All original players stay. Pause, single-round step, round
   history and jump-to-final controls are available.
2. **Evolution:** a separate state starts from the same initial society. Each generation
   plays its rounds from zero, then the instructor explicitly removes the bottom k,
   introduces one clone from each of the top k, and starts the next generation. Two
   charts show strategy counts after replacement and scores within the current generation.

Names are distinct spreadsheet-style labels A..Z, AA..; clones retain their root label
with a unique family suffix, e.g. A·1. Parentage is available on hover and in the generation
log. Originals and clones compete under identical rules. Every participant appears in
the scrollable ranking; tied scores share a rank. The old welfare and matchup heatmap
panels were removed, and the general projection now has two charts.

## Run a complete local demo

Requires Node 20+; the static frontend has no runtime dependencies; the Neon backend has its own package.

```sh
npm test
npm run serve
```

Open `http://localhost:4173/?demo=1`, `/admin/?demo=1` or `/live/?demo=1`. The deployed default uses the real Neon API. Append `?demo=1` to `/`, `/admin/` or `/live/` for **local demo mode**, which uses synthetic participants and local storage. In the instructor view, choose the 50-person demo. Demo login is deliberately local and unprotected; it does not authorize the production backend. Production administrative operations always check server authentication. A normal local demo never writes to the database.

## Structure

```text
index.html                  student registration
admin/index.html            private instructor operations (public static shell)
live/index.html             public immersive projection
assets/characters/          original exported mascot SVGs
css/                        parchment / retro interface
js/mascots.js               seven distinct vector characters and variants
js/registration.js          durable browser ID, pending request and recovery
js/api.js                   simple POST, timeout, retries, jitter
js/engine/                  seeded strategies, tournaments, evolution, analytics, worker
js/visualization/           arena, charts and leaderboard
js/checkpoints.js           IndexedDB experiment recovery
neon/                       production Neon API, SQL schema and integration tests
apps-script/                archived Sheets implementation, not used by production
scripts/load-test.js        real endpoint load scenarios
scripts/build-static.js     public files only
scripts/serve.js            local static server
tests/                      deterministic engine and real-backend-code unit tests
tests/e2e/                  Playwright mobile / instructor / projection journeys
docs/                       Persian guide and validation status
.github/workflows/          tests, browser tests and Pages deployment
```

## Neon backend setup

Production uses a public Neon Function next to private PostgreSQL in the same branch.
The static website remains on GitHub Pages. See [backend setup](neon/README.md) for the
SQL migration, secure deployment and environment variables. Never put `DATABASE_URL`,
API keys or instructor secrets in `js/config.js` or a public repository. Neon supplies
the function's database connection at runtime.

The isolated `conflict` schema contains sessions, participants, immutable snapshots,
runs, public results, private audit and login-rate counters. Database unique indexes
protect one active registration per browser/session and one record per request key.
There are no invitation tables, invitation codes or student accounts.

The former Sheets deployment is archived, with failed capacity evidence preserved in
[validation](docs/VALIDATION.md). Its [historical setup](docs/ARCHIVED-SHEETS.md) is not
part of the current deployment or a classroom fallback.

### API

All requests are JSON serialized with `Content-Type: text/plain;charset=utf-8` and `redirect:follow`. No custom authentication headers or preflight are needed. Responses are `{ok:true,data:...}` or `{ok:false,code,message,retryable}`. Do not use opaque `no-cors` responses as confirmation.

Public actions: `session`, `register`, `recover`, `results`, `login`. `register` takes `sessionId,browserId,key,name,fullName,studentId,strategy`; `recover` takes the session and browser ID. The random browser identifier is a recovery capability: do not share it. Receipt responses contain nickname, character, ID, receipt and timestamp only.

Protected actions: `createSession`, `participants`, `remove`, `lock`, `reopen`, `publish`. Supply the signed short-lived `token` in the body. Tokens are stored only in sessionStorage, which is available to same-origin scripts; do not host unrelated untrusted scripts at the same origin. `/admin/` being hidden is not a security boundary. Its static code is public.

A short PostgreSQL transaction coordinates registration, capacity and lobby snapshots
using the session row. Unique indexes remain authoritative. Lock acquisition waits at
most 200 ms; busy writes roll back and return retryable `BUSY`. No remote service is
called while a database lock is held. Committed receipt replay is checked before closed
lobby validation. Removal soft-resets the record; old request keys return `RESET`.

The instructor polls every five seconds without overlap and pauses while hidden.
Registered students do not continuously poll. Public results poll at random 18–32 second
intervals while visible. Simulations run in a local worker; matches and animation frames
are not sent to the database. Public results use one atomic JSONB result version rather
than spreadsheet chunks. Private identities never enter receipts, snapshots or results.

Verify the real Pages-to-Neon browser integration, including CORS, instructor login,
registration receipt, refresh and a second tab. Keep the main classroom separate from
synthetic load-test sessions.

## GitHub Pages

The included workflow runs unit tests and browser E2E tests, copies public files to `dist`, uploads the artifact and deploys it. In repository Settings → Pages → Build and deployment choose **GitHub Actions**. The expected repository base path is `/evolution-of-conflict/`. All HTML, modules, worker URLs and assets use relative paths, so custom subpaths work. Backend source, test data and docs are excluded from the Pages artifact.

Optional domain: configure a domain in Pages settings, create the DNS records GitHub documents, then enforce HTTPS once issued. No domain or DNS configuration is assumed.

## Classroom operation

1. Open `/admin/`, enter the instructor secret and create a new classroom session.
2. Copy the student URL or project the locally generated QR. No student name/ID appears in the QR.
3. Students select a mascot and enter real name, a 9-digit student number and a nickname. Format validation is intentionally light. Distribution remains hidden before the lobby closes.
4. Review private registrations. Use Remove / Reset to fix casual duplicates or unwanted entries while open. Have that browser refresh or use the reset check on the waiting screen.
5. Set payoff parameters, encounter rounds, warmups (default 2), eliminations (default 5), error rate and seed. A non-Chicken payoff matrix produces a warning.
6. Lock and start. The backend freezes the participant snapshot. The initial tournament eliminates nobody under the default warmup configuration.
7. Use Next generation, Play / Pause, stage controls, speed, history and detailed encounter viewer. Continuous playback animates representative encounters, elimination and reproduction. The stage button also demonstrates those steps separately. Nicknames can be hidden. Optional synthesized sound starts off.
8. Publish meaningful stage boundaries with Publish. The public page reconstructs the deterministic experiment from sanitized snapshot, config, seed and step count; same-browser projection also receives live BroadcastChannel updates. Network publication is explicit to avoid needless writes.
9. Championship ends at ≤10 humans or the configured generation limit, then scores a final tournament. Only surviving humans can be on the championship podium. NPC ecology may continue afterward. Equal scores are shown honestly; tie order uses a separate seeded stream.
10. Export complete JSON, ranking CSV or chart data. IndexedDB restores the instructor experiment after a refresh; JSON import recomputes the saved experiment rather than trusting stored results. Keep a JSON export before switching devices or clearing site data.

The population chart uses tournament observations (warmups can share generation 0). Extinct strategy averages are `null`, not zero. The matchup heatmap contains only observed encounters. The survival table shows living NPC descendants of each original ancestor. Representative animation is sampled independently from game randomness. Clone markers preserve the original strategy silhouette.

## Game mechanics

Default payoff: HH −4 each, HD 8/0, DD 3 each. Both actions are chosen from previous-round state. Memory resets for every pair. Execution errors flip actions; memories observe executed actions. Every unordered pair meets once per tournament; 50 agents produce 1,225 encounters. Scores reset each tournament. Seeded ties select top/bottom groups with no overlap; humans and NPCs receive identical fitness treatment. Clones inherit strategy and lineage only.

Seven strategies: Always Hawk; Always Dove; TFT starts D and copies the previous opponent action; Grim starts D and permanently retaliates after an H in the encounter; Random is an independent fair coin; Anti-TFT starts fair and plays opposite the previous opponent action; Turn-Taker starts fair, switches its own action after asymmetry and randomizes after HH/DD.

For the H/D-only experiment, πH=8−12p, πD=3−3p, p*=5/9. Finite complete round-robin equal-payoff crossing is h*=(5N+7)/9. The optional theory panel recalculates the crossing with altered conflict cost, shows payoff curves and a seeded population trajectory. It does not apply this crossing to all seven strategies or label discrete rank selection a replicator equation.

## Tests and real load validation

```sh
npm test
npm install --no-save @playwright/test
npx playwright install chromium
npx playwright test
```

Run `npm ci` and `npm test` inside `neon/` for SQL/API integration tests using PGlite. The root tests also retain archived Code.gs checks. Local logical-arrival tests validate invariants, not production concurrency. Browser E2E uses the explicit local demo. Real endpoint capacity is tested separately and recorded in VALIDATION.

For a real dedicated test session, enter credentials into environment variables privately (avoid shell-history literals). Never reuse a production classroom session. The load runner logs in, creates a **testOnly** session automatically and leaves synthetic data for inspection.

```sh
# API_URL and ADMIN_SECRET must already be set in your local environment.
SCENARIO=50-60 npm run load
SCENARIO=100-30 npm run load
SCENARIO=burst npm run load
SCENARIO=lock-race npm run load
```

Each report contains confirmed registrations, success rate, records, duplicates, missing receipts, retry/quota/network counts, median/p95/max latency and lock-snapshot consistency. It tests double requests, same-browser new keys, cross-browser key collision, discarded responses followed by replay, and race with lobby locking. In a lock race, `LOCKED` is an expected terminal rejection. Other scenarios target all valid participants eventually confirmed with zero duplicates. A test report is evidence only for its particular deployed endpoint, date and quota conditions.

See [validation status](docs/VALIDATION.md) for what has actually been run. Do not treat the designed capacity (50 normal, 100 worst case) as a measured guarantee. The retired Apps Script backend failed the 100-person target. Neon measurements apply only to the tested endpoint and conditions; browser/network cold starts can differ.

## Troubleshooting

- `BUSY`, 429, non-JSON quota pages or timeouts: keep the pending payload/key, allow retries; use manual recovery after the budget. Never create a new key merely because the response was lost.
- `LOCKED`: ask the instructor; a successful earlier idempotent request still recovers after locking.
- `RESET`: old request was removed; refresh and submit a fresh choice while the lobby is open.
- `UNAUTHORIZED`: log in again; verify the Neon runtime instructor secret and deployment.
- `CONFIG`: confirm the database migration and server-only ADMIN_SECRET, SIGNING_SECRET and HASH_PEPPER.
- CORS: verify the Neon invocation URL and PUBLIC_ORIGIN. Student routes stay anonymous; private routes require an instructor token. `no-cors` cannot confirm registration.
- No current live results: publish the latest stage, select the same session URL and manually refresh. Background tabs intentionally reduce requests.
- Local demo results are browser-local and not a cloud classroom. Use `?demo=1` explicitly for browser-local experiments; ordinary classroom links use the real backend.

## Scope and limitations

The core simulation, seven strategies, reliable registration protocol, instructor controls, public results, custom illustrations, charts, replay and exports are implemented. Student number/name checks validate format only. No fingerprinting, IP restrictions or device tracking are used. No roster is required.

Optional invasion by eliminated students and automatic parameter-sweep experiments are not included. Alternative scenarios can be run from the frozen population using changed settings and seed. Persian text uses installed Tahoma/Arial fallback (no external font dependency). Finite-run ecology labels require 6–8 observed compositions and describe fixed composition, periodic repetition, or changing composition with equal payoffs; they never claim mathematical stability. Insights include computed counts, conflict rates, growth, reproduction, extinction and ties. These are deliberate limits rather than fabricated conclusions.

## Official references

- [Neon Functions](https://neon.com/docs/compute/functions/overview)
- [Native database pools in Functions](https://neon.com/docs/compute/functions/get-started)
- [Neon function deployment](https://neon.com/docs/compute/functions/deploy)
- [GitHub Pages](https://docs.github.com/en/pages)
- [Custom Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Deployed browser load tests

Open `/admin/load-test.html` and sign in with the private instructor secret. Choose a scenario; each run creates a new `testOnly` session and never writes to the main classroom session. Reports include retries, latency, actual authoritative participant counts, replay safety and snapshot consistency. Export reports as JSON. This browser route also validates the actual Pages-to-Neon CORS path.

### Registration retry window

Initial randomized delay is 0–5 seconds; write-lock acquisition waits at most 200 ms. Automatic registration attempts stop after a 90-second wall-clock budget, including timeout/backoff delays. The pending payload, browser ID, original idempotency key and retry start time survive refresh. Explicit manual retry starts a new 90-second window with the **same key**. A timeout never turns into a new registration request identity. Instructor polling remains non-overlapping at five-second intervals; registered students do not poll.
