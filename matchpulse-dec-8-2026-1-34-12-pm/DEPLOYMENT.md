# MatchPulse deployment

Supabase stores the persistent match state. Cloudflare Pages serves the app and its same-origin API routes so admin login uses a secure cookie; the app does not need a computer or local server to stay running. Both services have free tiers. Supabase free projects can pause after one week without activity, so resume the project in the Supabase dashboard if that happens.

## Supabase database

1. Create a Supabase project on the Free plan.
2. Run `supabase/migrations/20261208000000_matchpulse.sql` once in the Supabase SQL Editor. It creates empty tables, enables row-level security, and limits data access to the server-side secret key.
3. Copy the secret key from **Project Settings → API Keys**. Keep it private. The Project URL is in `wrangler.toml`.

## Permanent website

1. In Cloudflare, create a Pages project connected to `dhruvgohil448/Matchpulse-App`, production branch `main`.
2. Set the root directory to `matchpulse-dec-8-2026-1-34-12-pm`, build command to `npm run build`, and output directory to `dist`.
3. Under **Settings → Variables and Secrets**, add these production secrets:
   - `SUPABASE_SERVICE_ROLE_KEY`: the private Supabase secret key.
   - `ADMIN_USERNAME`: the one organizer login name (default: `admin`).
   - `ADMIN_PASSWORD`: a strong password known only to the organizer.
   - `SESSION_SECRET`: a random secret of at least 32 bytes.
4. Deploy the production branch. Future pushes to `main` publish updates automatically.

The permanent admin URL is `https://<your-pages-project>.pages.dev/admin`. Every match gets a view-only `https://<your-pages-project>.pages.dev/live/<match-id>` link that can be copied or opened in WhatsApp. The new Supabase database starts empty; when the administrator first signs in, any old browser-only test matches are replaced by that empty server state.

## Updating the app

Edit the files in `matchpulse-dec-8-2026-1-34-12-pm`, commit your changes, and push them to the `main` branch on GitHub. Cloudflare Pages automatically builds and publishes each push. Check **Workers & Pages → matchpulse-app → Deployments** for build status. No local server needs to stay running.

## Local development

The Vite development server still supports local-only login (`admin` / `demo123` by default) and in-memory state. It does not connect to the deployed Supabase database.
