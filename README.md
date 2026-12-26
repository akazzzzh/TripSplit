# TripSplit

A local-first Node.js application for shared expenses, with modular vanilla JavaScript and the supplied TripSplit fonts, pictures, themes, and reference data. No build step or runtime package installation is needed.

## Run locally

Requires Node.js 22 or newer. In PowerShell:

```powershell
cd D:\Desktop\TripSplit
node server.mjs
```

Open **http://localhost:3000**. The first visit loads the sample Krabi, Flat 402, Football, and Ladakh groups. Settings → Start fresh archives the samples; New group creates your own. Keep using the same browser profile to retain your local account.

## Verification

```powershell
npm ci
npm test
npm run test:browser
```

The browser suite uses installed Google Chrome on Windows. Set `CHROME_PATH` if Chrome is elsewhere. The configuration is in `playwright.config.mjs`; no browser download is required. Tests use isolated server data under `.data/` and do not modify the sample fixture.

The arithmetic suite checks all six Krabi balances, the exact four-payment reference plan, 15 direct debts, currency precision and grouping, rounding, 1,000 seeded randomized zero-sum groups, keyword matching, picture locks, and partial payments. API tests check idempotency, conflicts, roles, private summary fields, revoked links, closed months, and payment validation. Browser tests cover adding/editing, all split modes, multiple payers, offline reload and reconnect, conflicts, undo, photos, exports, keyboard use, and responsive frames in both themes.

`npm run build:images` regenerates the included 480, 960, and 1600 pixel WebP assets from the original JPEGs. `npm run check` checks application entry-point syntax.

## Data and offline operation

- The complete device state is written to IndexedDB and mirrored in localStorage. Each mutation has its own UUID and is queued before network sync.
- The service worker caches the application, fonts, and small versions of every picture. After the first online visit, direct routes reload offline. Larger pictures fall back to the cached small version without signal.
- The server writes `.data/database.json` through an atomic replacement. Back up this directory. `DATA_DIR` changes its location. Do not run multiple server processes against the same database file.
- Balances are derived from integer expenses and payments. Monetary multiplication and conversion use BigInt rational arithmetic; records contain safe integer smallest units. Rates are stored on individual expenses.
- Simultaneous group revisions stop sync and show both versions. The user chooses which group version to retain. Unrelated groups keep their changes. Activity preserves before/after snapshots for 30 days; deletion also offers an eight-second Undo.
- Group owners create or revoke random invite and summary codes. Server checks enforce access independently of the interface. Summary options are filtered on the server; emails, UPI IDs, notes, and receipts are excluded from summary responses.

## Configuration

Defaults are suitable for local use. The build plan intentionally leaves an email provider and exchange-rate provider undecided. The app does not invent live rates or pretend that an email was sent.

Environment variables:

| Variable              | Default / purpose                                                                |
| --------------------- | -------------------------------------------------------------------------------- |
| `PORT`                | `3000`                                                                           |
| `HOST`                | `127.0.0.1`; use `0.0.0.0` only when intentionally exposing the server           |
| `DATA_DIR`            | `.data` beside `server.mjs`                                                      |
| `PUBLIC_URL`          | Public HTTPS origin used in sign-in emails                                       |
| `SECURE_COOKIES`      | Set to `1` behind HTTPS                                                          |
| `EMAIL_WEBHOOK`       | Your configured email delivery endpoint                                          |
| `EMAIL_WEBHOOK_TOKEN` | Optional bearer credential for that endpoint                                     |
| `EXCHANGE_RATES`      | JSON mapping, such as `{"THB:INR":"2.70","USD:INR":"85.00"}`; sample values only |

Email delivery receives a JSON POST with `to`, `subject`, and `text`, and must return a successful HTTP status. Sign-in links are single-use and expire after 15 minutes. Signing in from another device connects it to the same account. Without delivery configuration the sign-in form explains that email is unavailable; all local features remain usable. Google sign-in is not configured.

Rates can always be entered manually. `EXCHANGE_RATES` supplies operator-configured rational rates, not a live financial feed. An expense added offline is marked “About”; once a configured rate is available after reconnecting, that expense is updated once and the change is recorded in Activity. Without a configured rate it retains the saved estimate until the user confirms a rate. Existing confirmed expenses do not change automatically.

JPG and PNG uploads are cropped and re-encoded in the browser, removing EXIF metadata. HEIC works when the browser has a decoder; otherwise the upload explains that the file needs conversion to JPG. Image and story exports download PNGs; PDF uses the browser’s Print / Save as PDF flow. Reminders copy ready-to-send text. UPI hands off through the standard deep link with a copyable ID fallback, then requires explicit confirmation; it never verifies bank transfers itself.

For public deployment, supply HTTPS, the public origin, email delivery, chosen rates, and persistent storage/backups. This implementation uses a single-process JSON store. Horizontal scaling requires a transactional database adapter. Visual matching has been checked against the supplied references at the requested widths; screenshots and automated layout checks do not establish pixel equality or a full WCAG audit across every browser.

## Source map

- `server.mjs`: static serving, sessions, permission checks, revision conflicts, links, email hand-off, configured rates, persistence.
- `app/money.mjs`, `engine.mjs`, `parser.mjs`: money, splits, balances, exact/greedy settlement, and live parsing.
- `app/store.mjs`, `storage.mjs`, `sw.js`: offline state, durable queue, synchronization, and caching.
- `app/app.mjs`, `views.mjs`, `panels.mjs`, `expense.mjs`, `ui.mjs`: routes, shared layout, screens, dialogs, and keyboard interaction.
- `app/media.mjs`: crop/upload, metadata removal, CSV, image/story export.
- `tokens.css`, `app/styles.css`: shared theme tokens and responsive styling.
- `reference/`, `html/`, and `screens/`: original reference material, kept intact.

## Google sign-in and account lifecycle

The sign-in screen uses a white Continue with Google button. New visitors see it before the app; the optional guest path is still available. Authenticated first-time users receive a four-step tour, with completion saved on their account. Sign out syncs changes and saves the profile before clearing device data; a subsequent Google sign-in restores the account. Delete account permanently removes the profile and owned groups and resets onboarding. Financial history in other people's groups is retained with account details removed.

Create a Google OAuth **Web application** client and configure:

```dotenv
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
PUBLIC_URL=http://localhost:3000
```

Register this exact authorized redirect URI:
`http://localhost:3000/api/auth/google/callback`

Then launch with `node --env-file=.env server.mjs`. For deployment use the HTTPS public origin and corresponding callback URI. Credentials stay on the server. Without credentials the button explains the missing configuration; it does not simulate Google authentication.

Account deletion clears local profile/drafts and IndexedDB, expires the server session, and resets onboarding. Other open tabs are notified to close their database connections and return to sign-in, preventing stale state from restoring a deleted profile. Fresh guest profiles use the neutral name Guest; they never assume a sample person?s identity.

## Automatic .env and Google Identity Services ID tokens

`node server.mjs` now reads the project-root `.env` automatically. Existing process environment variables take precedence; comments, blank lines and single/double-quoted values are supported. `.env` stays ignored by Git and is never served as a public file.

The GIS flow requires only `GOOGLE_CLIENT_ID`. Register your app's exact origins (for local development, `http://localhost:3000` and optionally `http://127.0.0.1:3000`) under **Authorized JavaScript origins** in Google Cloud. The existing authorization-code redirect flow is separate and still needs its client secret and public URL.

- `GET /api/auth/config`: public client ID and enabled status only.
- `POST /api/auth/google`: JSON `{ "credential": "<Google ID token>" }` from the same origin, or with matching GIS CSRF cookie/body values.
- The server checks the Google RS256 signature against HTTPS-fetched JWKS, caches keys using their cache lifetime, and validates issuer, exact audience, boolean verified email and expiration. It identifies accounts by Google's stable `sub`, rotates session cookies, and migrates the current guest's groups to the matching account.

Tests use locally signed fixtures and a test-only mocked Google key response; no production verification bypass exists. Real Google sign-in additionally depends on the configured authorized origins and an actual Google-issued credential.

## Vercel and Supabase deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for the database schema, Vercel environment variables, routing, private-key handling, concurrent snapshot protection and deployment smoke checks. Local `node server.mjs` continues to use `.data/database.json` when Supabase is not configured.
