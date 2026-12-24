# Nexum

All your streaming subscriptions in one interface: browse, search, keep one watchlist, and see which of the services you already pay for has each title.

Built with Next.js, TypeScript, Tailwind CSS, PostgreSQL (Drizzle) and better-auth.

## Run it

You need Node 22 and PostgreSQL 16 (or Docker).

```bash
cp .env.example .env        # then set BETTER_AUTH_SECRET
docker compose up -d        # skip if you run Postgres yourself
npm install
npm run db:migrate
npm run db:seed             # optional demo account: demo@nexum.local / nexum-demo
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run db:generate` | Create a migration after editing `src/server/db/schema.ts` |
| `npm run smoke` | Starts the production build and signs in; needs `npm run build` and the demo account |

GitHub runs all of these on every pull request (`.github/workflows/checks.yml`).

## Desktop app

On Windows, this puts a Nexum icon on your desktop. No Docker or PostgreSQL needed:

```bash
npm install
npm run desktop:setup
```

The icon opens Nexum in its own Chromium window (`desktop/`) and runs the database and server while it's open. It signs you in without a password, using the last account you used, or a new one the first time. Profile PINs still apply. Data lives in `NexumDev` in your user folder. After pulling an update, close Nexum and run both commands again.

## Real and sample data

| | Without `TMDB_ACCESS_TOKEN` | With it |
| --- | --- | --- |
| Titles, ratings, artwork | Fictional sample library, labelled in the app | TMDB |
| Availability | Fictional | JustWatch data, through TMDB, refreshed daily |
| Rental prices, leaving dates | Fictional | Not published by TMDB, so not shown |
| Blender open movies | Real, and play inside Nexum | Same |

The sample titles are invented on purpose, so sample availability can't be mistaken for a claim about a real film. TMDB's API is free for non-commercial use; a commercial launch needs an agreement with TMDB.

## What works with each service

Netflix, Disney+, Prime Video and the other subscription services have no public API for playback, accounts or viewing progress. Nexum doesn't work around that:

- **Playback** happens in the service's own app or site. Nexum opens its official search page, or its home page when search can't be linked. YouTube videos play inside Nexum through the official IFrame player.
- **Subscriptions** are entered by the user. Nexum never asks for streaming passwords.
- **Progress** is measured for embedded videos and entered by the user for everything else.

The Services page shows this per provider, generated from each adapter's `capabilities`.

## How it's organised

```
src/providers/            One adapter per streaming service
src/server/catalog/       Metadata sources (tmdb, sample, open) behind one interface
src/server/recommendations/  Taste model, ranking and home page rows
src/server/               Library, notifications, watch parties, sessions
src/actions/              Validated server actions for every change
src/app/, src/components/ Interface
```

**Add a streaming service:** create `src/providers/<name>.ts` with `defineProvider`, override only the capabilities it really has, and list it in `src/providers/index.ts`.

**Add a metadata source:** implement `CatalogSource` from `src/server/catalog/source.ts`. Set `features` honestly, because the interface explains the gaps instead of guessing.

Every title leaves the catalogue through `src/server/catalog/index.ts`, which applies the profile's age limit. Keep it that way when adding features.

## Before production

- Schedule `POST /api/cron/notifications` with `Authorization: Bearer $CRON_SECRET`, for example hourly. Without it, notifications are only worked out while someone has Nexum open.
- Connect an email provider to better-auth for address verification and password resets. Neither exists yet.
