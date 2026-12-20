# AntiJobster

Compare jobs or candidates in a ranked list. On desktop, the selected result opens alongside the list, with pay, working arrangements, shared skills and requirements in view. On a phone, tap a result to read it and use **Back to jobs** or **Back to candidates** to return to your place. A conversation opens only when the candidate and recruiter both choose **Interested** for the same opening.

## Try it locally

Use Node.js 24 LTS (tested on 24.24.0) and npm. In the repository root:

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For a different port, use `npm run dev -- --port 3286`. No credentials, database installation or remote artwork are needed for the demo. The first load starts embedded PostgreSQL and may take a few seconds. To try the built app, stop the dev server and run `npm run build` followed by `npm start`.

1. As Luka, start in **Discover**. Select Forma’s Senior Frontend Developer role to see four matching skills and the missing one. Compare nearby results, search by company or skill, filter by work mode and pay, or sort by **Newest first** or **Highest pay**. Use the bookmark to keep an undecided job under **Saved**.
2. Choose **Interested** on the Forma role. Nina has already expressed interest, so you can select **Send a message** immediately.
3. Open the account menu, select **Switch to recruiter**, then open Luka’s unread conversation in **Matches**. Reply, switch back and reload. Recruiters compare candidates for one **Active opening** at a time and can sort by name or lowest requested pay. **Reset demo** restores the sample profiles and conversations.

Keyboard shortcuts in Discover and Saved: `/` focuses search, `j` and `k` move between results, and `↑` expands the selected details. Press `←` to pass, `→` to express interest, or `z` to undo the latest eligible decision. Shortcuts pause while you type or have a dialog open.

Demo access is not a login. Each browser gets a separate sample workspace via an HTTP-only cookie. Its data survives reloads, not a server restart, cookie expiry (24 hours without use), or switching server instances. Use fictional information only. Signing in does not import demo data.

## Enable real accounts

The app uses Clerk for identity and a server-only PostgreSQL connection for persistence. Supabase Postgres works without Supabase Auth or a client API key.

1. Use an existing Clerk application, enable your preferred sign-in methods and configure its allowed domains. Copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`. The publishable key is public; never expose the secret key.
2. Set `DATABASE_URL` to a PostgreSQL connection URI. For Supabase, use **Connect** to obtain the session pooler URI, or the transaction pooler URI for short-lived app servers. Use the table-owning database role, URL-encode special characters in the password and use TLS with certificate verification. If needed, supply the provider's CA via `NODE_EXTRA_CA_CERTS` before starting Node. Do not use an `anon` or `service_role` API key as a database password.
3. **For a new database only**, review `db/001_jobster.sql` and verify the target before writing. Run `npm run db:migrate` once with an authorized owner connection, or apply that SQL in the Supabase SQL editor as the same owner. Skip this step if the private schema is already installed. Keep `jobster` out of Supabase's exposed Data API schemas. The migration revokes public access and enables row-level security without public policies. The backend uses the owning role and enforces access per authenticated user. Do not put `DATABASE_URL` in a `NEXT_PUBLIC_` variable.
4. Restart development or rebuild with the publishable key set, and keep the server variables available at runtime. Open **Sign in**. Account settings and sign-out live in the account menu. Billing is not enabled, and the app has no subscriptions or charges.

To check matching with real accounts, sign in as two different people in separate browser profiles. As the job seeker, complete **Profile**, enable **Open to work** and save. As the second person, switch to recruiter, set a company in **Profile**, and publish an active position under **Openings**. Express interest on both sides of that position. Each account has separate job-seeker and recruiter profiles; an account cannot match with itself.

## Interface and appearance

`src/components/Compare.tsx` manages the list, selection and shortcuts; `src/components/Cards.tsx` renders result rows and details. The dark interface uses local [shadcn/ui](https://ui.shadcn.com/) components in `src/components/ui` for buttons, dialogs, dropdown menus, inputs, switches and textareas. `components.json` defines aliases and styling conventions. Tailwind CSS 4 runs through the Turbopack loader in `next.config.ts`; shared styles and theme colors live in `src/app/globals.css`. Inter and Manrope are bundled locally.

Open the account menu, then **Settings → Appearance → Winter**. Select **Standard** to switch back. Standard is the default. The browser remembers each account's choice on this device across both roles; the demo has its own preference. Set `featureFlags.winterTheme` in `src/lib/constants.ts` to `false` to hide the option and force Standard even for a saved winter preference. Change it to `true` to offer the option again. Rebuild after editing for production. No PostHog connection is required or configured.

## Verification

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

`npm test` runs the actual SQL migration and service against a fresh in-memory PGlite database. It exercises independent member identities, visibility, ownership, mutual interest, messages, invalid input, and demo isolation. It does not contact Clerk or Supabase.

For the optional two-connection concurrency test, use a **disposable local** PostgreSQL database named `antijobster_test`. Migrate it first with `DATABASE_URL` pointing to that database. Then set `TEST_DATABASE_URL` to its local URI and run `npm run test:postgres`. This test overlaps a profile edit and visibility change, waits for row-lock contention, and verifies both edits survive. It creates and removes a temporary account.

With the app running, in another terminal run `npm run test:http`. This checks two separate browser sessions against the actual API and verifies an unauthenticated request cannot access a real account. It uses localhost:3000 by default; set `TEST_ORIGIN=http://127.0.0.1:3286` for another local port. Set `EXPECT_CLERK=1` if Clerk is configured (401 for signed-out requests; 503 when unconfigured).

## Scope and limitations

- Next.js App Router and React serve the interface. `src/proxy.ts` enables Clerk when configured. `src/app/api/[space]/route.ts` separates `/api/demo` from `/api/account`; the account route requires Clerk's verified user ID and never falls back to a demo identity. The two endpoints use separate stores and the same matching logic in `src/server/service.ts`.
- New seeker profiles start hidden. A visible profile and its optional HTTPS CV link can be seen by recruiters with an active opening. Hiding a profile or pausing a position removes it from new discovery, not existing conversations. CV file hosting and uploads are not included.
- **Best match** ranks results by the number of shared skills. Search and filters act on the current list. Messages refresh on focus and roughly every 15 seconds while the tab is visible. This version loads the full results and conversation history; add pagination, abuse controls and retention policies before a high-volume launch.
- Member data requires a PostgreSQL migration and configured Clerk credentials. Local tests are not a live sign-in or a hosted database acceptance test.