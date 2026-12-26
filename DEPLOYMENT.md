# Deploy TripSplit to Vercel with Supabase

The app has no external runtime dependencies. Local startup stays `node server.mjs` (or `npm start`). Without Supabase configuration it reads and atomically replaces `.data/database.json` as before. Existing local data is not automatically uploaded to a cloud project.

## 1. Create the private database table

Create a Supabase project and run **all of `supabase/schema.sql`** in its SQL editor. This creates the singleton `tripsplit_state` table, enables RLS, removes anonymous/authenticated table access, and installs revision triggers. Do not omit the triggers: they prevent one serverless instance from overwriting another instance's changes.

Get the project URL and legacy **service_role** key from Supabase project settings. These are server environment variables; never put the key in client code, a public asset, a `VITE_`/`NEXT_PUBLIC_` variable, or source control.

## 2. Configure Vercel

Import the repository into Vercel using the **Other** framework preset and select Node.js **22.x or later** in Project Settings. The committed `vercel.json` configures the build command, public asset directory, function bundle and routing. No Vercel or Supabase SDK is required.

Set these environment variables for each intended environment (Production and, if used, Preview):

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | `https://YOUR-PROJECT.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Project's server-only service_role key |
| `GOOGLE_CLIENT_ID` | Google OAuth web application's client ID |
| `SECURE_COOKIES` | `1` for HTTPS deployments |
| `PUBLIC_URL` | Your canonical HTTPS origin, without a trailing slash |

GIS authentication needs only the Google client ID. The optional legacy authorization-code flow additionally requires `GOOGLE_CLIENT_SECRET` and its matching callback redirect URI. Add your exact deployed origin to the Google client's **Authorized JavaScript origins**. If using the legacy flow, also register `https://YOUR-DOMAIN/api/auth/google/callback`. Configure Google's branding with the TripSplit app name. Preview domains need their own authorized origins; using a fixed staging domain is easier than registering every preview URL.

Use separate Supabase projects for staging/preview and production so preview tests cannot modify production data. Deploy after saving environment variables; changes require a new deployment.

Vercel fails closed without cloud configuration; it does not silently write to an ephemeral filesystem. Supplying only one Supabase variable returns a configuration error from database-backed APIs; public Google configuration remains available. `.env` is local-only and is excluded from the deployment upload.

## 3. Routing and static assets

`api/index.mjs` exports the Node request/response handler without starting a listener. `/api/*` and share/invite/summary paths route to it. Other app URLs fall back to the handler's SPA response, including the `noindex` behavior for `/s/*`.

The build copies only approved browser assets into `public/`: the app shell, browser modules, tokens, fonts, pictures, icons, manifest and service worker. Server code, local data, environment files, reference designs and tests are excluded. Vercel serves those assets directly; the function includes `index.html` for SPA/share routes. The app's service worker and modules use revalidation headers.

## 4. Persistence, atomicity and recovery

The built-in `fetch` adapter loads `GET /rest/v1/tripsplit_state?id=eq.main&select=data` with server-only `apikey` and bearer headers. It saves `POST /rest/v1/tripsplit_state` with `Prefer: resolution=merge-duplicates` and `{ id: "main", data, updated_at }`.

Each instance queues the database-backed API read/mutate/commit cycle and reloads cloud state for each such request. `GET /api/auth/config` bypasses the database and queue, creates no session and remains available during database outages. Responses (including session cookies) are buffered until a successful commit. This also persists guest sessions created by a read request, so a cold start does not lose ownership. Cloud requests never create `.data` directories or temporary files.

The JSON snapshot contains an internal `_revision`. The PostgreSQL triggers compare revisions under the row lock; a stale writer is rejected instead of overwriting newer data. The app returns HTTP 503 with `Retry-After: 1` on a rejected commit or database outage. Expense mutations remain queued locally for retry; direct actions such as login may require the user to retry. Failed requests are not replayed automatically on the server, avoiding duplicate external effects. No failed write is acknowledged as saved. The next request reloads committed state.

This single-snapshot design serializes writes across the whole app. It fits an initial deployment, but large snapshots or high contention need normalized tables and transaction-based mutations. Embedded photos enlarge the snapshot. Vercel request/response size limits still apply and can be lower than the local upload limit. Configure backups/PITR in Supabase according to your deployment needs.

## 5. Verification

Run locally:

```powershell
npm test
npm run test:browser
npm run check
node scripts/vercel-build.mjs
node server.mjs
```

Mocked Supabase tests cover REST URLs/headers, upserts, revision conflicts, write ordering, retries after failures, session durability, per-request reloads and absence of local disk writes. They do not execute PostgreSQL triggers against a real project. After deploying, verify:

1. `/api/auth/config` returns only the public Google client ID; `/.env`, `/server.mjs` and `/.data/database.json` return 404.
2. Sign in, create a group and expense, then confirm the `main` row is populated and survives another request/deployment.
3. Open two browsers, edit different groups concurrently, and confirm both changes persist (retry a reported conflict if needed).
4. Check an invite/summary link, direct SPA navigation, sign out/sign in, and offline queue synchronization.
5. Confirm Google login works from the actual registered HTTPS origin.

No live cloud deployment or database provisioning is performed by these local commands. Your Vercel deployment URL is assigned by Vercel once you deploy.

## Production API troubleshooting

The handler trims surrounding whitespace/quotes from Google and Supabase environment values. Both the bare Supabase project origin and an origin ending in `/rest/v1/` are accepted and normalized to one REST prefix. Prefer setting the bare project URL in Vercel. Saving environment changes requires a new deployment.

If the homepage works but APIs return JSON 503, the request is reaching the Node function. After deploying this version, check `/api/auth/config` first: it must return the public client ID without contacting Supabase. Then inspect the `code` from `/api/bootstrap`:

| Code | Action |
| --- | --- |
| `SUPABASE_CONFIGURATION_INVALID` | Set both Supabase variables, using a valid HTTPS project URL, then redeploy. |
| `CLOUD_DATABASE_AUTH` | Verify the service-role key belongs to the same project and the table grants permit the service role. |
| `CLOUD_DATABASE_SCHEMA` | Verify the project URL and run the complete `supabase/schema.sql` in that project. |
| `CLOUD_DATABASE_TIMEOUT` / `CLOUD_DATABASE_UNAVAILABLE` | Check whether the Supabase project is paused or unreachable; resume it and retry. Requests use a 15-second database timeout. |
| `CLOUD_DATABASE_SNAPSHOT` | Inspect the main row's data shape and restore a valid snapshot; do not delete user data to silence the error. |
| `CLOUD_DATABASE_CONFLICT` | Retry the mutation against the latest committed state. |

An empty table is supported: the first successful bootstrap creates the main row with a valid snapshot and revision. Missing tables and invalid credentials return controlled errors rather than falling back to local or empty data. No production secret or upstream response body is returned to clients.

The `SUPABASE_SERVICE_ROLE_KEY` variable accepts either the legacy service_role JWT or a new `sb_secret_...` server key. Legacy keys are sent in both `apikey` and bearer headers; new secret keys are sent only in `apikey`, since they are not JWTs. Use a key from the same Supabase project as `SUPABASE_URL`. Anonymous/publishable keys are insufficient for this private snapshot table. See https://supabase.com/docs/guides/getting-started/api-keys.
