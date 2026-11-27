# تکامل تعارض · The Evolution of Conflict

An original Persian, RTL classroom evolutionary game based on repeated Hawk–Dove / Chicken. Vanilla ES modules, static GitHub Pages frontend, Google Apps Script API and private Google Sheets storage. No student accounts, passwords, Google login or invitation codes.

Students enter a full name and a **nine-digit student number** for lightweight format validation, then a public nickname and one of seven strategies. Persian and Arabic numerals are normalized. This does not verify against a university roster or establish identity. Only nicknames and gameplay are public. The browser restriction is intentionally bypassable using incognito, cleared storage, a different browser or device.

## Run a complete local demo

Requires Node 20+; the deployed app has no runtime dependencies.

```sh
npm test
npm run serve
```

Open `http://localhost:4173/?demo=1`, `/admin/?demo=1` or `/live/?demo=1`. The deployed default uses the real Google API. Append `?demo=1` to `/`, `/admin/` or `/live/` for **local demo mode**, which uses synthetic participants and local storage. In the instructor view, choose the 50-person demo. Demo login is deliberately local and unprotected; it does not authorize a Google backend. Production administrative operations always check server authentication. A normal local demo never writes to Google.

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
apps-script/                actual Apps Script backend and fallback bridge
scripts/load-test.js        real endpoint load scenarios
scripts/build-static.js     public files only
scripts/serve.js            local static server
tests/                      deterministic engine and real-backend-code unit tests
tests/e2e/                  Playwright mobile / instructor / projection journeys
docs/                       Persian guide and validation status
.github/workflows/          tests, browser tests and Pages deployment
```

## Google backend setup

1. Create a **private** Google Sheet dedicated to this game. Do not publish it or enable public link access.
2. Choose Extensions → Apps Script. Paste `apps-script/Code.gs` into Code.gs. Add an HTML file `Bridge` containing `apps-script/Bridge.html`.
3. In Project Settings, show the `appsscript.json` manifest and replace it with the provided manifest. Scopes are Sheets access and owner email for the setup owner check; execution is V8, timezone Asia/Tehran.
4. Run `setup` from the editor and authorize the Google Sheets scope. It creates headers and private signing / hashing secrets. Setup verifies the signed-in script owner and rejects anonymous bridge callers. The spreadsheet ID is inferred when run from the bound sheet; otherwise add Script Property `SPREADSHEET_ID`.
5. In Project Settings → Script properties, set `ADMIN_SECRET` to a unique random secret of at least 20 characters. Set optional `ADMIN_TTL_MS` (default one hour, max two hours). Keep these secrets out of files, URLs and GitHub. Rotating `SIGNING_SECRET` invalidates outstanding tokens. Credentials and admin tokens travel in POST bodies, never query parameters.
6. Deploy → New deployment → Web app. Execute as **Me (owner)**; allow **Anyone** to register without a Google account. Google authorization and any account security interstitials must be completed by the owner. A Workspace domain policy can prevent anonymous access; verify from an unsigned browser.
7. Copy the deployment **`/exec`** URL. Copy `js/config.example.js` to `js/config.js`, set the URL, `demo:false`, public site URL, and an actual session ID after creating the first session. A `?session=UUID` classroom URL overrides the default.
8. Deploy a new Apps Script version whenever backend code changes; editing source alone does not update an existing deployment.

### Private schema

| Tab | Purpose |
| --- | --- |
| Sessions | session ID, name, open/locked state, snapshot pointer, seed/config, test flag, started flag |
| Participants | authoritative record: session, participant, nickname, strategy, browser hash, idempotency hash, timestamp, receipt, **private full name/student number**, active/removed |
| Snapshots | immutable frozen nickname/strategy population |
| SimulationRuns | compact run metadata written on result publication; repeated publication updates the existing run |
| Results | public whitelisted, versioned chunks (35,000 chars per cell); committed marker |
| Audit | private administrative actions |

No invitation table or invitation protocol exists. Removal is a soft reset while the lobby is open. An old removed request gets `RESET`; the student can make a new choice with a new idempotency key. A session that has published a simulation cannot reopen; make a new session. Earlier snapshots are retained for audit, with one authoritative pointer on the session.

### API

All requests are JSON serialized with `Content-Type: text/plain;charset=utf-8` and `redirect:follow`. No custom authentication headers or preflight are needed. Responses are `{ok:true,data:...}` or `{ok:false,code,message,retryable}`. Do not use opaque `no-cors` responses as confirmation.

Public actions: `session`, `register`, `recover`, `results`, `login`. `register` takes `sessionId,browserId,key,name,fullName,studentId,strategy`; `recover` takes the session and browser ID. The random browser identifier is a recovery capability: do not share it. Receipt responses contain nickname, character, ID, receipt and timestamp only.

Protected actions: `createSession`, `participants`, `remove`, `lock`, `reopen`, `publish`. Supply the signed short-lived `token` in the body. Tokens are stored only in sessionStorage, which is available to same-origin scripts; do not host unrelated untrusted scripts at the same origin. `/admin/` being hidden is not a security boundary. Its static code is public.

`LockService.getScriptLock().tryLock(200)` protects all conflicting writes. Idempotency lookup occurs before rejecting a closed lobby. Browser uniqueness and capacity are checked inside that same lock. Registration commits one row, not competing duplicate state in different tabs. Locking the lobby creates the snapshot under the same lock. The lock is always released in a nested `finally`, with a flush before release. Participant cells are preformatted during owner setup rather than during each registration. Cache entries contain row hints only: returning a cached idempotent receipt requires rereading its authoritative Sheet row and checking the active/reset status. New registrations still use locked uniqueness checks; the cache is never proof of a write. Session row hints also require fresh status reads. Busy requests fail quickly with retryable `BUSY`.

Sheet reads are bounded at 20,000 rows per tab. Archive old sessions before reaching that bound; this is a small-classroom backend, not an unbounded analytics database. The instructor polls the lobby every five seconds without overlap and pauses while hidden. Registered student pages do not continuously poll. Public results poll at random 18–32 second intervals while visible. Simulations run in a worker locally; no match or frame is sent to Sheets.

### Browser integration and fallback

Test a real Pages registration from a fresh browser after deployment. Verify that `fetch` follows Google's ContentService redirect and returns readable JSON. Confirm that the receipt matches a private Participants row, then reload and open a second tab. Do not assume the deployed origin's CORS works from unit tests.

If direct transport fails, open `APPS_SCRIPT_EXEC_URL?bridge=1` as a top-level page and enter the session ID. The compact fallback uses `google.script.run` to reach the same dispatcher with the same locking, browser IDs, persisted pending payload and receipts. Storage is origin-specific, so the bridge and GitHub page are separate browser scopes. Use one registration entry point consistently within a classroom session. The bridge is an operational fallback, with simplified artwork.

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

Backend unit tests run the actual Code.gs in a VM with fake Google services. Their 100 logical arrivals test checks invariants, **not real Apps Script execution concurrency**. Browser E2E uses the local demo. Real Google deployment behavior must be tested separately.

For a real dedicated test session, enter credentials into environment variables privately (avoid shell-history literals). Never reuse a production classroom session. The load runner logs in, creates a **testOnly** session automatically and leaves synthetic data for inspection.

```sh
# API_URL and ADMIN_SECRET must already be set in your local environment.
SCENARIO=50-60 npm run load
SCENARIO=100-30 npm run load
SCENARIO=burst npm run load
SCENARIO=lock-race npm run load
```

Each report contains confirmed registrations, success rate, records, duplicates, missing receipts, retry/quota/network counts, median/p95/max latency and lock-snapshot consistency. It tests double requests, same-browser new keys, cross-browser key collision, discarded responses followed by replay, and race with lobby locking. In a lock race, `LOCKED` is an expected terminal rejection. Other scenarios target all valid participants eventually confirmed with zero duplicates. A test report is evidence only for its particular deployed endpoint, date and quota conditions.

See [validation status](docs/VALIDATION.md) for what has actually been run. Do not treat the designed capacity (50 normal, 100 worst case) as a measured guarantee. Google's limits include 30 simultaneous executions per user and 1,000 per script; initial random delay, exponential jitter and fast busy responses reduce pressure but do not erase those limits.

## Troubleshooting

- `BUSY`, 429, non-JSON quota pages or timeouts: keep the pending payload/key, allow retries; use manual recovery after the budget. Never create a new key merely because the response was lost.
- `LOCKED`: ask the instructor; a successful earlier idempotent request still recovers after locking.
- `RESET`: old request was removed; refresh and submit a fresh choice while the lobby is open.
- `UNAUTHORIZED`: log in again; verify the Script Property secret and deployment version.
- `CONFIG`: run setup, confirm private spreadsheet ID and a 20+ character ADMIN_SECRET.
- CORS: verify `/exec`, owner execution and anonymous access; use the top-level bridge if necessary. `no-cors` cannot confirm registration.
- No current live results: publish the latest stage, select the same session URL and manually refresh. Background tabs intentionally reduce requests.
- Local demo results are browser-local and not a cloud classroom. Use `?demo=1` explicitly for browser-local experiments; ordinary classroom links use the real backend.
- Google authorization can be blocked by institution policy. The owner must complete authorization and any security handoff; no credential scraping is used.

## Scope and limitations

The core simulation, seven strategies, reliable registration protocol, instructor controls, public results, custom illustrations, charts, replay and exports are implemented. Student number/name checks validate format only. No fingerprinting, IP restrictions or device tracking are used. No roster is required.

Optional invasion by eliminated students and automatic parameter-sweep experiments are not included. Alternative scenarios can be run from the frozen population using changed settings and seed. The bridge has a simplified interface. Persian text uses installed Tahoma/Arial fallback (no external font dependency). Finite-run ecology labels require 6–8 observed compositions and describe fixed composition, periodic repetition, or changing composition with equal payoffs; they never claim mathematical stability. Insights include computed counts, conflict rates, growth, reproduction, extinction and ties. These are deliberate limits rather than fabricated conclusions.

## Official references

- [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas)
- [Apps Script Web Apps](https://developers.google.com/apps-script/guides/web)
- [LockService](https://developers.google.com/apps-script/reference/lock/lock-service)
- [GitHub Pages](https://docs.github.com/en/pages)
- [Custom Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Deployed browser load tests

Open `/admin/load-test.html` and sign in with the private instructor secret. Choose a scenario; each run creates a new `testOnly` session and never writes to the main classroom session. Reports include retries, latency, actual authoritative participant counts, replay safety and snapshot consistency. Export reports as JSON. This browser route also validates the actual Pages-to-Apps-Script CORS path.

### Registration retry window

Initial randomized delay is 0–5 seconds; write-lock acquisition waits at most 200 ms. Automatic registration attempts stop after a 90-second wall-clock budget, including timeout/backoff delays. The pending payload, browser ID, original idempotency key and retry start time survive refresh. Explicit manual retry starts a new 90-second window with the **same key**. A timeout never turns into a new registration request identity. Instructor polling remains non-overlapping at five-second intervals; registered students do not poll.
