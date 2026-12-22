# ACTICOS Sports and Events

Cricket tournament management, sports events and player/team registration platform.

## Stack

- **Client:** React, Vite, TypeScript, Tailwind CSS, GSAP
- **Server:** Node.js, Express, TypeScript
- **Database:** Neon Postgres, accessed with Drizzle ORM and `node-postgres`
- **Auth:** JWT with role-based access

## Features

- Tournament, team, player and match management
- Public tournament directory, team directory and player profiles
- Team join requests with admin approval
- Tournament registration requests with admin approval
- Digital member ID cards with a unique QR code per account and public verification
- Team points tables for leagues
- News and events management
- Player profiles and profile edit requests
- Admin dashboard, users/roles, fees, inquiries and audit logs

## Project Structure

`client` and `server` are independent projects with their own dependencies. The root `package.json` is a convenience launcher only: it runs both projects and has no root `node_modules`.

```text
client/   React/Vite public site and admin console
server/   Express API and Neon Postgres schema
```

## Digital ID and QR verification

Every registered account gets a stable member ID derived from its user ID. Open **Dashboard → My ID Card** to print or save the pass. The QR code is unique per account and opens the public `/verify/<userId>` page, which shows only the member name, member ID, role and active status.

## Run Everything

From the project root:

```bash
npm start
```

This starts the API and the client together:

- Client: `http://localhost:5173`
- API: `http://localhost:8790`
- Health check: `http://localhost:8790/api/health`

The launcher installs dependencies for `server/` and `client/` the first time it runs. It requires a valid database URL in `server/.env` or the workspace `.env.local` (see below).

## Run The Server

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

- API: `http://localhost:8790`
- Health check: `http://localhost:8790/api/health`

Add the Neon pooled and direct connection strings to `server/.env`, or let the Neon CLI write them to the workspace `.env.local`:

```text
DATABASE_URL=postgresql://...-pooler...
DATABASE_URL_UNPOOLED=postgresql://...
```

The API loads the workspace `.env.local` first and then applies `server/.env` overrides.

Apply versioned migrations and seed base data:

```bash
npm run db:migrate
npm run db:seed
```

Optionally import the existing leagues, tournaments, venues and news from the legacy API:

```bash
npm run db:import-legacy
```

The server seeds base roles, accounts, venues and news automatically when the database is empty.

Seeded login accounts:

- **Admin:** `admin@seven295sports.com` / `Admin@123`
- **Player/fan:** `user@seven295sports.com` / `demo1234`

Change the seeded admin password before using the application in production.

### Database commands

Run these inside `server/`:

```bash
npm run db:generate   # generate a reviewed SQL migration from schema changes
npm run db:migrate    # apply pending migrations
npm run db:seed       # seed base data
```

Use the pooled `DATABASE_URL` for the application and the direct `DATABASE_URL_UNPOOLED` for migrations. `npm run db:push` remains available for disposable local databases only.

## Run The Client

Open a second terminal:

```bash
cd client
npm install
npm run dev
```

- Client: `http://localhost:5173`

The client points to `http://localhost:8790` by default in development. Set `VITE_API_URL` in `client/.env` if the API runs elsewhere.

## Validation

Inside `client/`:

```bash
npm run typecheck
npm run lint
npm run build
```

Inside `server/`:

```bash
npm run typecheck
```

## Deployment

Build the client inside `client/`:

```bash
npm run build
```

Run the API from `server/` as a long-running Node process:

```bash
npm run start
```

Set `VITE_API_URL` when building the client if the API is hosted on a different origin. The API reflects any `Origin`, so cross-origin frontends are allowed without extra CORS configuration.

### Vercel

The API is ready to run as a Vercel Serverless Function on the Node.js runtime.

1. Import this repository in Vercel and set the project **Root Directory** to `server`.
2. Vercel reads `server/vercel.json`; all `/api/*` requests are routed to the single function in `server/api/index.ts`, and Hono performs the nested route matching.
3. Add the following Environment Variables for Production and Preview:
   - `DATABASE_URL` — the Neon **pooled** (`-pooler`) connection string. The function uses a small per-instance pool (3 connections by default, override with `DB_POOL_MAX`).
   - `JWT_SECRET` — a random string of at least 32 characters. The function refuses to start in production without it.
   - Email delivery: set any ONE provider — `GMAIL_USER` + `GMAIL_APP_PASSWORD` (Gmail App Password), or `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`, or `RESEND_API_KEY` / `BREVO_API_KEY` / `EMAIL_WEBHOOK_URL`. Also set `MAIL_FROM` and `CONTACT_NOTIFY_EMAIL` (`acticossportsandevents@gmail.com` is used by default). If no provider is configured in production, contact-form leads fall back to FormSubmit's keyless relay and the first submission requires one-time email confirmation.
4. Apply the schema before the first deploy (from your machine, using the direct URL):

   ```bash
   cd server
   npm run db:migrate
   npm run db:seed   # optional base data
   ```

5. Deploy and verify `https://<project>.vercel.app/api/health`.

Notes:

- `server/public/` contains a minimal landing page so Vercel's static build has an output directory (`outputDirectory: "public"` in `vercel.json`). The API itself is served from `/api/*`.
- Use the pooled connection string on Vercel. `DATABASE_URL_UNPOOLED` is only needed for local migrations.
- The API is a standard request/response Hono app and runs as a Vercel Node.js function.
- Keep the explicit `.js` extensions on relative imports in `server/src` and `server/api`. Vercel runs the compiled function as Node ESM, which requires them; omitting them produces `FUNCTION_INVOCATION_FAILED` / `ERR_MODULE_NOT_FOUND`.
- Vercel limits request bodies to 4.5 MB.
- Do not rely on `AUTO_SEED` on Vercel; the function never seeds automatically.
- Set `VITE_API_URL` to the Vercel API URL when building a separately hosted client. Leave it unset when the client and API share an origin.

## Security

Environment files (`.env`, `.dev.vars`), Neon context files, local build output and dependencies are ignored by Git. Never commit JWT secrets or production credentials.
