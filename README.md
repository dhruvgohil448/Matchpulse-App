# MatchPulse

MatchPulse is a responsive cricket scoring and tournament app. Organizers can set up quick matches or round-robin tournaments, score ball by ball, and share a read-only live scoreboard with spectators.

## Live app

- **Admin:** [matchpulse-app.pages.dev/admin](https://matchpulse-app.pages.dev/admin)
- **Spectator:** each match has its own `/live/<public-id>` link. In the admin app, open **Share Link** to copy it or share it through WhatsApp. Spectators do not need an account and cannot access scoring controls.
- **Repository:** [dhruvgohil448/Matchpulse-App](https://github.com/dhruvgohil448/Matchpulse-App)

The application source is in the `matchpulse-dec-8-2026-1-34-12-pm/` subdirectory. Do not open its `index.html` directly from the filesystem; JavaScript modules must be served by Vite or Cloudflare Pages.

## Features

### Quick matches

- Create a match without creating a tournament; reuse recent teams or enter new team names.
- Set a series length from 1 to 50 matches. Each series match is created separately.
- Set innings length from 1 to 50 overs and team size from 2 to 15 players.
- Flip a coin for the toss, select the winner’s decision to bat or bowl, and choose opening batters and the opening bowler.
- Choose detailed or quick scoring mode.

### Tournament management

- Create a tournament with a name, season, location, teams, and overs per innings.
- Generate round-robin fixtures. Odd-sized tournaments include a bye.
- View fixtures, teams and squads, registrations, standings, points, and net run rate.
- Launch a tournament fixture in the scorer and associate its result with the tournament.
- Registration status and Google Forms controls are present in the tournament interface. A live Google Forms connection and response import are not currently implemented.

### Ball-by-ball scoring

- Record runs from 0 to 6, boundaries, wides, no-balls, byes, leg-byes, and penalty runs.
- Record bowled, caught, LBW, run out, stumped, hit wicket, and retired-out dismissals.
- Track batter and bowler figures, legal balls, overs, extras, strike rotation, free hits, and innings targets.
- Choose opening batters for each innings, the next batter after a wicket, and a new bowler after an over.
- Undo the latest delivery, correct a delivery, or apply a manual score adjustment with a reason and audit history.
- End a match early, record the result, and select or change the Player of the Match. The award view summarizes the player’s contribution, including runs and boundaries.

### Spectator and presentation

- Share a match-specific, view-only live scoreboard through the system share sheet, copy link, or WhatsApp.
- View live score, innings, scorecard, over history, result, toss, and Player of the Match without signing in.
- Use the light or dark theme, responsive layouts, animated score changes, and ball, wicket, and match-end celebrations.
- The app uses a cricket-first visual language with pitch-green score panels, clean scorecard surfaces, and boundary-orange actions, inspired by mobile cricket scoring apps.

## Technology

- React 19, TypeScript, and Vite
- Tailwind CSS 4 via the Vite plugin
- Motion for UI and scoring animations
- Lucide React icons
- Cloudflare Pages for the website and server-side Pages Functions
- Supabase Postgres for persistent tournament and match records

The scoring rules and match state transitions live in `matchpulse-dec-8-2026-1-34-12-pm/src/domain/cricketEngine.ts`. Pages Functions in `matchpulse-dec-8-2026-1-34-12-pm/functions/` handle authentication, organizer state, and public match reads. The Supabase migration creates JSONB-backed records with row-level security; access is performed server-side with the service key.

## Run locally

### Requirements

- Node.js 22 or a compatible current LTS release
- npm

### Install and start

From the repository root, enter the app directory and install dependencies:

```bash
cd matchpulse-dec-8-2026-1-34-12-pm
npm install
npm run dev
```

Open [http://localhost:3000/admin](http://localhost:3000/admin). The Vite development server listens on all network interfaces, so a phone on the same Wi-Fi can use `http://<computer-lan-ip>:3000/admin` while the server is running. `localhost` on a phone refers to the phone itself. Local development requires the computer and server to remain on for the session.

The local Vite API uses an in-memory state and is for development only; it is not the persistent Supabase deployment. Its default development login is `admin` / `demo123`. Set `MATCHPULSE_ADMIN_USERNAME` and `MATCHPULSE_ADMIN_PASSWORD` in the environment to override those local defaults. Never use development credentials for the deployed admin account.

### Useful commands

```bash
npm run dev       # Start the Vite development server on port 3000
npm run lint      # TypeScript type-check (tsc --noEmit)
npm test          # Run the Node test suite for the cricket engine
npm run build     # Create a production build in dist/
npm run preview   # Preview the static Vite build locally
```

`npm run preview` serves the static build only; it does not emulate Cloudflare Pages Functions or Supabase. Use the deployed site to verify authentication and persistent data.

## Deploy and configure

The production site is hosted on Cloudflare Pages and uses Supabase for persistent data. The Pages project is connected to the `main` branch; pushes trigger a build and deployment. Deployment setup details are also in [DEPLOYMENT.md](matchpulse-dec-8-2026-1-34-12-pm/DEPLOYMENT.md).

### Supabase

1. Create a Supabase project.
2. In its SQL Editor, run [`supabase/migrations/20261208000000_matchpulse.sql`](matchpulse-dec-8-2026-1-34-12-pm/supabase/migrations/20261208000000_matchpulse.sql) once.
3. Copy the project’s secret key from **Project Settings → API Keys**. Keep it server-side; do not add it to client code, commit it, or put it in `VITE_*` variables.

### Cloudflare Pages

The current Pages project is `matchpulse-app`, with production branch `main`, build command `npm run build`, and output directory `dist`. The app is in the `matchpulse-dec-8-2026-1-34-12-pm` subdirectory of the repository; configure that as the Pages root directory if creating the Pages project again.

Set these values under **Settings → Variables and Secrets** for the production environment:

| Name | Type | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | Variable | Supabase project URL; already declared in `wrangler.toml` for this project. |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret | Private server-side access to Supabase. |
| `ADMIN_USERNAME` | Secret | The single organizer account’s username. |
| `ADMIN_PASSWORD` | Secret | The organizer account’s password. |
| `SESSION_SECRET` | Secret | Random signing secret of at least 32 bytes for secure admin sessions. |

Production login credentials are configured in Cloudflare and are not stored in this repository. The admin session is an HTTP-only, secure, same-site cookie. The public match endpoint omits the private audit log; admin-only endpoints require a valid session.

### Deploy future changes

1. Edit the app files in `matchpulse-dec-8-2026-1-34-12-pm`.
2. Run `npm run lint`, `npm test`, and `npm run build` as appropriate for the change.
3. Commit and push the changes to `main`.
4. Check **Workers & Pages → matchpulse-app → Deployments** in Cloudflare. The production URL is [https://matchpulse-app.pages.dev](https://matchpulse-app.pages.dev).

The permanent organizer entry point is [https://matchpulse-app.pages.dev/admin](https://matchpulse-app.pages.dev/admin). Each match’s spectator URL is generated by the app and follows `https://matchpulse-app.pages.dev/live/<public-id>`.

## Data and security notes

- Production match and tournament state is saved in Supabase and restored after an authenticated organizer signs in.
- A new Supabase database starts empty. Do not expect browser-only development data or demo matches to appear in production.
- The organizer state save operation writes the current complete match and tournament collections. Use the intended single-organizer account rather than concurrent admin sessions.
- The Supabase service key and session-signing secret must remain Cloudflare secrets. Do not commit credentials or paste them into public issues.
- Supabase free projects may pause after a period without activity; if the app cannot load or save data after inactivity, check/resume the project in the Supabase dashboard.

## Project layout

```text
matchpulse-dec-8-2026-1-34-12-pm/
  src/
    App.tsx                   App state, routes, authentication flow, and match actions
    components/               Admin, scorer, tournament, share, and spectator UI
    domain/cricketEngine.ts   Cricket rules, innings projections, results, and standings
    domain/setupValidation.ts Match and tournament input validation
    domain/types.ts           Shared TypeScript data types
    lib/publicLink.ts         Spectator URL generation and public route parsing
  functions/
    api/auth/                 Admin login, session check, and logout
    api/admin/state.ts         Read and save organizer-owned state
    api/live/[publicId].ts    Public match reads and admin-only match writes
    shared/platform.ts        Cookie/session signing and Supabase helpers
  supabase/migrations/        Database schema and state-save RPC
  vite.live-board.ts          Local-only development API and live preview support
```

## Testing checklist

[`TEST_CASES.md`](matchpulse-dec-8-2026-1-34-12-pm/TEST_CASES.md) lists the manual acceptance scenarios for tournament setup, quick matches, lineup selection, toss, scoring, corrections, match completion, public sharing, and Player of the Match. Automated cricket-domain tests run with `npm test` from the app directory; tournament form details, browser navigation, public rendering, and deployment persistence also need manual end-to-end verification.
