# ACTICOS Sports and Events

Cricket tournament management, sports events and player/team registration platform.

## Stack

- **Client:** React, Vite, TypeScript, Tailwind CSS, GSAP
- **Server:** Node.js, Express/Hono, TypeScript
- **Database:** Firebase Realtime Database (`https://acticos-sports-default-rtdb.firebaseio.com`), accessed via the Firebase Admin SDK through a Drizzle-compatible adapter
- **Images:** Cloudinary (`acticos-sports` folder); only HTTPS URLs are stored in Firebase
- **Auth:** JWT with role-based access and `pbkdf2` password hashes

See [CLOUDINARY-AND-FIREBASE-SETUP.md](CLOUDINARY-AND-FIREBASE-SETUP.md) for credential setup, security rules, migration details and the exact Vercel environment variable list.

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

`client` and `server` are independent projects with their own dependencies. The root `package.json` is a convenience launcher only.

```text
client/   React/Vite public site and admin console
server/   Express/Hono API, Firebase RTDB adapter and Drizzle schema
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

The launcher installs dependencies for `server/` and `client/` the first time it runs. It requires `server/.env` with Firebase and Cloudinary credentials (see below).

## Run The Server

```bash
cd server
npm install
cp .env.example .env
# Put the Firebase service account JSON in server/services-account.json
# (gitignored), or set FIREBASE_SERVICE_ACCOUNT as a JSON/base64 string.
npm run dev
```

- API: `http://localhost:8790`
- Health check: `http://localhost:8790/api/health`

Required environment variables in `server/.env`:

- `FIREBASE_DATABASE_URL` — `https://acticos-sports-default-rtdb.firebaseio.com`
- `FIREBASE_SERVICE_ACCOUNT_PATH=services-account.json` (or `FIREBASE_SERVICE_ACCOUNT` JSON/base64)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER`
- `JWT_SECRET`, plus one email provider (`GMAIL_USER` + `GMAIL_APP_PASSWORD`, SMTP, or an HTTP API key)

The API loads the workspace `.env.local` first and then applies `server/.env` overrides.

### Database commands

Run these inside `server/`:

```bash
npm run setup:verify    # check Firebase + Cloudinary connectivity
npm run rules:apply     # publish/verify database.rules.json
npm run db:check        # check Firebase reachability
npm run db:seed         # idempotent base roles/accounts seed (never overwrites existing rows)
npm run cloudinary:static # re-upload static assets (idempotent)
```

## Run The Client

Open a second terminal:

```bash
cd client
npm install
npm run dev
```

- Client: `http://localhost:5173`

The client points to `http://localhost:8790` by default in development. Set `VITE_API_URL` in `client/.env` if the API runs elsewhere. Static images resolve through `client/src/lib/cloudinary.ts` and `client/src/lib/cloudinary-manifest.json`; admin-uploaded images are stored as Cloudinary URLs in Firebase.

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

Or from the root: `npm run typecheck` and `npm run build`.

## Deployment

The API is ready to run as a Vercel Serverless Function on the Node.js runtime. Set the Firebase + Cloudinary environment variables in Vercel as listed in [CLOUDINARY-AND-FIREBASE-SETUP.md](CLOUDINARY-AND-FIREBASE-SETUP.md) (do **not** set `DATABASE_URL` or `NEON_*`), then deploy and verify `https://<project>.vercel.app/api/health`.

Notes:

- Firebase Realtime Database rules are locked (`".read": false, ".write": false`); the browser has no Firebase SDK access and the server uses the full-privilege Admin SDK, which bypasses rules. Never open public read/write rules — user records contain password hashes.
- The API sets `Cache-Control: no-store, max-age=0` on all data responses so admin edits appear immediately on the website.
- `server/vercel.json` routes `/api/*` to `server/api/index.ts`; keep explicit `.js` extensions on relative imports in `server/src` and `server/api`.
- Vercel limits request bodies to 4.5 MB.

## Security

Environment files (`.env`, `.dev.vars`), service account keys (`services-account*.json`), local build output and `backups/` are ignored by Git. Never commit JWT secrets or production credentials.
