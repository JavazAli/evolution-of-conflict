# Neon backend

GitHub Pages serves the existing Persian game. A public Neon Function supplies the API;
PostgreSQL stores sessions, participants, immutable snapshots and public replay results.
Students do not sign in. The instructor keeps the existing password-based signed session.

## Current migration status

The `conflict` schema has been applied to project `chicken game`, production branch.
The default classroom session retains its previous UUID. Old Sheets data stays archived;
synthetic load-test registrations are not imported. The Neon Function is deployed; all four actual endpoint load profiles passed.
The GitHub Pages frontend is configured to use its public invocation URL.

Nine local backend integration tests execute the SQL schema using PGlite. They exercise
receipts, idempotency, private fields, validation, per-session browser uniqueness,
capacity 100, teacher reset, lobby locking, result publication, and authentication.
PGlite serializes calls: it is not evidence of production concurrency or response time.

## Deployment

1. `npm ci` in this directory; `npm test`.
2. Apply `schema.sql` in Neon SQL Editor inside a transaction, or run `npm run migrate`
   with a server-only `DATABASE_URL` supplied in the process environment.
3. Deploy `functions.js` using Neon CLI/config, or `node deploy.js`. The latter accepts
   one JSON line over hidden stdin: `apiKey`, `adminSecret`, `signingSecret`, `hashPepper`.
   Use a project-scoped deployment key. Never store credentials in source or frontend config.
4. Neon injects `DATABASE_URL`. Retain stable `HASH_PEPPER` across redeployments so browser
   receipts continue to recover. Preserve `SIGNING_SECRET` unless intentionally expiring
   instructor sessions. `ADMIN_SECRET` has at least 20 characters, other secrets at least 32.
5. Set only the public invocation URL in `../js/config.js` after acceptance testing.

Native Functions share a module-level `pg` pool (maximum five connections), attached with
`attachDatabasePool`. Short database-only row transactions coordinate registrations,
capacity, reset and lobby close. `lock_timeout` is 200 ms; a busy transaction rolls back
and returns retryable BUSY. Uniqueness constraints remain authoritative across function
instances. A committed receipt may replay after closure. An old removed key returns RESET.

## API and privacy

POST a JSON body with `Content-Type: text/plain;charset=utf-8`. Responses retain the
existing `{ok,data}` / `{ok:false,code,message,retryable}` contract.

Public actions: session, register, recover, results, login. Protected actions:
createSession, participants, remove, lock, reopen, publish. Administrative tokens have
a Neon-specific audience and a one-hour expiry. Browser CORS permits only the classroom
GitHub Pages origin. CORS is not authentication; every private action verifies its token.

Full name and a nine-digit student ID are validated, with Persian/Arabic digits normalized.
These are self-entered classroom details, not verification against a student roster.
Only the instructor participant endpoint exposes them. Public receipts, frozen populations
and published results whitelist nickname and strategy fields. Browser and request IDs are
HMAC-hashed with a stable private pepper. There is no fingerprinting, IP rule or student login.

The frontend retains its 0–5 s initial random delay, persistent request key and pending
choice, 90 s automatic retry budget with jitter, manual retry, receipt recovery and tab
synchronization. Registered students do not poll. The teacher polls every five seconds.

## Actual endpoint acceptance

Use `../scripts/load-test.js` with secrets only in process environment. Run scenarios
`50-60`, `100-30`, `burst`, `lock-race` in newly created test-only sessions. Reports contain
synthetic counts and timings, never credentials or student identity. Require all expected
registrations confirmed, no duplicate or lost records, stable replay receipts, protected
cross-browser key collisions, and a consistent immutable lobby snapshot. Keep reports in
`../docs/validation/` only after real deployment. Do not claim capacity from local tests.
