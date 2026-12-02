# Ratefolio · COMP 426 final project

A full-stack social journal for books, movies, television, and games. Built with Next.js App Router, React, TypeScript, Supabase Auth, PostgreSQL, and a REST API consumed asynchronously with `fetch`.

## Run locally

Requires Node 20.9+ and npm. Dependencies are already installed in this checkout.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` (or use the existing `.env`). Also set the server-only `DATABASE_URL` to your existing Supabase PostgreSQL pooler connection. No service-role key is needed. Never commit secrets.

The application is connected to the existing eight-table Supabase database. Drizzle configuration loads the private DATABASE_URL from .env.local or .env and limits synchronization to the eight application tables in the public schema. The schema preserves existing identities, indexes, constraints, and RLS policies.

To review and explicitly synchronize the schema:

```bash
npx drizzle-kit push --explain
npx drizzle-kit push
```

The verified push reported **No changes detected** because the tables already exist and match the local definitions. Builds and tests never run migrations or seed data. Using mutation forms writes application data to the configured database.

## Features

- Public catalog with title search, type filters, sorting, and pagination.
- Authenticated media creation, duplicate detection, and creator-only editing.
- One 1–10 rating and review per user per media; edit/delete your review.
- Likes and comments; edit/delete your own comments.
- Profiles with bios, avatar URLs, review history, follows, and visible lists.
- Following feed with pagination.
- Public/private custom, backlog, in-progress, and completed lists.
- Signup/login/logout with session cookies and email confirmation support.
- Responsive layouts, keyboard focus, and loading, empty, and error states.

Ratings use **10 = best** and **1 = worst**. A post is a review linked to media, avoiding a redundant posts table.

## Code map

| Path | Purpose |
| --- | --- |
| `app/page.tsx` | Discover catalog |
| `app/media/[id]/`, `app/media/new/` | Media details, reviews, and creation |
| `app/profile/[id]/`, `app/people/`, `app/feed/` | Community and following |
| `app/lists/`, `app/settings/` | Collections and profile editing |
| `app/login/`, `app/signup/` | Authentication |
| `app/api/[...path]/route.ts` | REST endpoints, validation, ownership |
| `components/media/` | Typed asynchronous data and feature components |
| `server/db/schema.ts` | Drizzle schema aligned with the existing tables; no automatic sync |
| `tests/api.test.cjs` | Isolated tests; no network or database writes |

The old starter tRPC endpoint returns 410; the application uses REST throughout.

## Verification

```bash
npm test
npm run typecheck
npm run build
```

API tests inject mocked Auth and PostgreSQL transports into the actual route handler. They verify access checks, validation, ownership, forged authorship, self-follow prevention, duplicate handling, and aggregates. Authenticated integration writes were not performed on the remote database.

Signup depends on the existing profile-creation trigger. Data access uses the server-only PostgreSQL connection because the existing Supabase Data API roles lack table grants. Every sensitive endpoint checks session identity and ownership, and list reads explicitly enforce public/owner visibility. No database grants or policies were changed.

The local `next dev` command printed a dependency security advisory and exited. Address the Next.js security update before publishing. The production preview uses `npm run build` followed by `npm start`.

## Submission documents

- [Project overview](docs/PROJECT.md)
- [Database schema and relationships](docs/DATABASE.md)
- [REST API reference](docs/API.md)
- [Showcase guide](docs/SHOWCASE.md)
- [Vercel deployment](docs/DEPLOYMENT.md)

Deployment has intentionally not been performed under the local-only instruction. Vercel publication remains a course requirement.
