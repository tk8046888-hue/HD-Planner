# Bloom 2027 deployment guide

All editions use the same index.html. Edit this source, install.js, sw.js or online.js and rebuild. Do not maintain copies in dist. Serve each edition at the root of a different HTTPS origin. Never put Demo and Buyer on one public site. A unique origin keeps browser storage, cookies and service workers separate.

| Edition | Command | Static output | Vercel config |
|---|---|---|---|
| Free Demo | npm run build:demo | dist/demo | vercel.demo.json |
| Buyer | npm run build:buyer | dist/buyer | vercel.buyer.json |
| Online | npm run build:online | dist/online | vercel.online.json |

## Build and test

Use Node 22.15+ with npm and Chrome Stable. From the source directory run

```sh
npm ci
npm run build
npm test
```

Set CHROME_PATH to your browser executable if Chrome is outside its standard location. Tests generate separate .test-build assets and use disposable browser contexts, a loopback HTTP server, simulated Supabase API calls and a local PGlite database. They do not require a paid service or use production credentials. The suite checks database access, stale revisions, mobile layouts, offline saves and reloads, demo limits, account sign-in, offline synchronization, conflict handling, a second browser and logout. Use a dedicated staging project for the live checks below.

For a local preview, run `npx serve dist/buyer`, opening the reported localhost URL. Use a different port per edition. A file opened directly from disk cannot register a service worker. The original standalone index.html is still available for local use. A new hosted origin cannot access an old file or another deployment's storage. Export the original JSON before switching and import it in Settings. Re-enable the privacy lock after migrating.

## Edition behavior

- Free Demo starts with sample entries, allows five personal entries, and restricts backup import, removing examples, custom branding and privacy lock setup. Reset restores samples. Demo restrictions are client-side product limits. They cannot provide copy protection for downloadable JavaScript.
- Buyer starts empty on a new origin and reuses the existing bloom-life-1 key on the same origin. All planner functions work locally without any account or cloud SDK. Local data is tied to the browser and origin. Export backups regularly.
- Online requires an email code for the first session. First sign-in and initial download require connectivity. Afterward the app works offline with a cached account and available session. If authentication expires, reconnect and sign in with the same address. The install cache never handles account API requests.
- The entire planner is a single versioned document, including preferences, pictures and the local restore point. Edits save on the device first. Sync runs after writes, on connection and focus, and every 30 seconds while visible. The server accepts a write only for its current revision. When edits conflict, use Settings → Online account and choose Keep this device or Use cloud copy. Both replace a whole document. Export local changes first. There is no field-level merge.
- Enable the optional PIN or pattern to encrypt the planner payload before local storage and upload. The lock is shared across synced copies. Without the lock, the account and database access controls protect cloud access but the payload is readable to database administrators. A locked account still relies on device security. Short PINs and patterns can be guessed. The local lock is separate from email sign-in. Exported JSON contains plaintext data. Keep it private.
- Wait for Synced before signing out or switching devices. Sign out removes a clean local cache. Pending edits stay on this browser until the same account signs in again. Use trusted devices. Uninstalling, clearing site data or browser eviction can discard unsynced changes. Storage is browser-limited, especially for photos. SQL limits the serialized payload to 8 MiB and the browser may impose a lower quota.
- Permanent erase replaces the current document with an empty one, including the restore point. In Online this propagates once synced. It does not delete the authentication account, external backups or provider backups.

## Connect Online to Supabase

1. Create a dedicated Supabase project and enable email sign-in and registrations. Run schema.sql in the SQL editor as the project database owner. This creates the planner table, owner read policy, and authenticated revision-checked save function. Do not disable row level security.
2. Under Authentication → Email Templates → Magic Link, include the numeric token in the message, for example `<p>Your Bloom code is {{ .Token }}</p>`. Configure the production Site URL. Set up verified custom SMTP, email rate limits and transactional mail delivery before taking real signups. Check [email OTP](https://supabase.com/docs/guides/auth/auth-email-passwordless) and [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).
3. In the Online Vercel project set SUPABASE_URL to the project HTTPS URL without a trailing slash, and SUPABASE_PUBLISHABLE_KEY to the public sb_publishable_ key. Use separate staging values for Preview. These two values are bundled in the client. Never provide a database password, secret or service-role key. No other edition needs these values.
4. For a configured local build in PowerShell use

```powershell
$env:SUPABASE_URL = 'https://your-project-ref.supabase.co'
$env:SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_your_key'
npm run build:online
```

Without either variable a local build shows setup instructions and cannot sign in. A Vercel build fails when the variables are absent. Rebuild after changing variables. Do not upload an unconfigured Online folder as a live product.

## Three independent Vercel projects

Use the Vercel CLI from the source root. Authenticate with `vercel login`. Create three empty projects in the same Vercel team with framework Other and Node.js 22.x. Set VERCEL_ORG_ID to the team ID and set VERCEL_PROJECT_ID separately for each command. The CLI uses the supplied project ID to avoid accidentally deploying a different edition to the last linked project. The CLI reads the chosen configuration via [--local-config](https://vercel.com/docs/cli/global-options). Only each project's outputDirectory is served.

```powershell
$env:VERCEL_ORG_ID = 'team_REPLACE'
$env:VERCEL_PROJECT_ID = 'prj_DEMO_REPLACE'
vercel deploy --local-config vercel.demo.json --prod

$env:VERCEL_PROJECT_ID = 'prj_BUYER_REPLACE'
vercel deploy --local-config vercel.buyer.json --prod

$env:VERCEL_PROJECT_ID = 'prj_ONLINE_REPLACE'
vercel deploy --local-config vercel.online.json --prod
```

Omit --prod for staging previews. If using Git integration instead, configure three projects with the same repository and root, selecting the matching build command and output directory above. Ensure each uses its matching configuration file for the security headers, or copy that file to vercel.json on a dedicated deployment branch. Keep .env files and archives out of Git. Never deploy the whole workspace as static files.

A login-free Buyer URL is accessible to anyone who has the address. Distribute privately or through your own purchase-delivery mechanism. Online email registration also does not validate payment. Set your own access policy before publishing. Keep domains stable to retain local data. The Vercel configs restrict connections, disallow framing and retain inline scripts and styles for compatibility with the existing UI.

## Installation and release checks

Open the final HTTPS URL online first and allow the worker to activate. Under Settings select Install app. Supporting browsers show their native prompt. On Android use Chrome's Install app or Add to Home screen. On iOS/iPadOS use Safari → Share → Add to Home Screen and choose Open as Web App when available. On Windows use Chrome or Edge install. On macOS use Chrome or [Safari → File → Add to Dock](https://support.apple.com/en-us/104996) on supported releases. Availability depends on [browser installation support](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable). Installed icons and names come from the manifest. Personal logo changes affect the planner only.

Before release, test each installed app on physical target devices. Close and reopen offline after the first load. Check the manifest, icons and active service worker. Close all open windows of the app to activate an updated worker. Test fresh install and upgrade from a previous version. On staging, send an actual OTP to two separate accounts. Verify independent data, sync the first account between devices, edit both offline and resolve the conflict. Verify lock/unlock, backup import, sign-out and reset with disposable data. Review database backups and privacy disclosures before accepting real financial records.
