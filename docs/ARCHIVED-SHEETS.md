# Archived Sheets backend

Superseded by Neon after the actual 100-person load test failed. Do not configure the live classroom frontend to use this endpoint. The old private Sheet is retained as an archive.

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

