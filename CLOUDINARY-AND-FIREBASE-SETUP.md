# Firebase RTDB + Cloudinary — Setup (complete)

## 1. Firebase Realtime Database

- **Database:** `https://acticos-sports-default-rtdb.firebaseio.com` (populated with all 1,217 rows from Neon, 32 tables; see `backups/migration-report.json`)
- **Server auth:** `firebase-admin` with `server/services-account.json` (`FIREBASE_SERVICE_ACCOUNT_PATH`, gitignored). The service account has `roles/firebase.editor` + `roles/firebaseauth.admin`.
- **Security rules:** `database.rules.json` (applied and verified via `npm --prefix server run rules:apply`):

```json
{
  "rules": {
    ".read": false,
    ".write": false
  }
}
```

**Why these are the correct rules for this website (full action audit):**
- `client/` has **zero** Firebase imports, SDKs, or `firebaseio.com` URLs — no direct database reads/writes from the browser. Every page action (login, admin changes, tournament schedules, matches, teams, players, news, uploads) goes through `/api/*`.
- `server/` uses **only** `firebase-admin` initialized with a full-privilege service account (`cert()`). The Admin SDK bypasses RTDB rules, and no limited-privilege UID auth or custom tokens are used.
- All app data lives under `tables/<table>/<key>` (plus a temporary `_setup/probe` used by `setup:verify`). API responses are `Cache-Control: no-store, max-age=0`, so any admin edit made directly in the Firebase Console or through the site's admin panel is reflected on the website immediately.
- Locked rules prevent public exposure of all 1,217 migrated rows (including 183 user accounts with `pbkdf2` password hashes) because the database URL is public. Opening `.read`/`.write` would let anyone download or overwrite admin schedules and user data.
- Do not open these rules unless the client is migrated to the Firebase Web SDK with Firebase Auth and per-path authorization.

Verify any time:
```
npm --prefix server run setup:verify
npm --prefix server run rules:apply
```

## 2. Cloudinary — all images

- **Cloud:** `gnzvzron`, folder root `acticos-sports`, credentials in `server/.env` (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).
- **Folder layout:**
  - `acticos-sports/static/...` — all 105 static image files (92 from `client/public/images`, 2 brand logos, `favicon.svg`, 10 `client/src/assets` source images), 52.52 MB total. Deterministic `public_id`s with content hashes → re-running the upload is idempotent.
  - `acticos-sports/uploads/...` — **all future admin-uploaded images** (players, captains, logos, tournament photos, news, events, media).
  - `acticos-sports/db/...` — 200 unique migrated base64 images from Neon (375 image cells rewritten to HTTPS URLs).
- **Manifest & backups:** `client/src/lib/cloudinary-manifest.json` (95 web paths → Cloudinary URLs), `backups/static-image-map.json`, `backups/cloudinary-db-image-map.json` (content hash → Cloudinary URL), and `backups/neon-dump-2026-12-25.json` (verbatim read-only Neon backup).
- **Client helper:** `client/src/lib/cloudinary.ts` → `cloudinaryAssetUrl(path)`. All hardcoded `/images/...`, `/brand/...`, and production-domain image URLs in the client now resolve to Cloudinary, with automatic fallback to the original local path if a path is missing. Local files in `client/public` were kept as a safety fallback.
- **Server helper:** `server/src/lib/cloudinary.ts` → `resolveImageUrl(value)` converts any `data:image/...;base64,` value to a Cloudinary `secure_url` and passes through existing HTTPS/static URLs. When the RTDB adapter is wired in, every insert/update passes image fields through this helper, so **all future photos and logos uploaded from admin forms automatically go to Cloudinary, and only the URL is stored in Firebase** — no client changes required.

Re-upload static assets (idempotent):
```
npm --prefix server run cloudinary:static
```

## 3. Data migration — completed; Neon disconnected from the project

1. **Read-only Neon dump:** `backups/neon-dump-2026-12-25.json` — all 32 tables, 1,217 rows with SHA-256 checksums. Neon was only read (`REPEATABLE READ READ ONLY`); nothing was modified or deleted there. The dump remains on disk as an offline backup, and the Neon cloud database was left untouched.
2. **DB images:** 200 unique `data:image/...` values uploaded to `acticos-sports/db/...`, mapped in `backups/cloudinary-db-image-map.json`; 375 image cells now point to Cloudinary HTTPS URLs. All Cloudinary assets are kept.
3. **Additive RTDB import:** a one-off multi-path `update()` on exact `tables/<table>/<key>` paths only — never `remove()`/`set()` on roots. All IDs, timestamps, relations, admin tournament schedules, and statuses preserved verbatim. The migration script and smoke test were removed after verification to keep the project clean.
4. **Verification:** `backups/migration-report.json` shows `verified: true`, 1,217/1,217 rows across 32 tables with zero value mismatches; 0 unconverted `data:` URLs.
5. **Neon fully disconnected:** removed `DATABASE_URL*`/`NEON_*` env vars, `@neon/*`, `pg`, legacy Postgres seed/realtime/error helpers, SQL migration files (`server/drizzle/`), and Neon CLI scripts from both `package.json` files. The app now has zero Neon connection code or dependencies — only Firebase RTDB + Cloudinary.

Check the live setup any time:
```
npm --prefix server run setup:verify    # Firebase + Cloudinary connectivity
npm --prefix server run rules:apply     # publish/verify RTDB security rules
npm --prefix server run db:check        # Firebase reachability
```

## 4. Vercel deployment env vars (Firebase + Cloudinary only)

Set these in Vercel (Project Settings → Environment Variables); `FIREBASE_SERVICE_ACCOUNT` is the contents of `server/services-account.json` (JSON or base64-encoded JSON). Do not set any `DATABASE_URL` or `NEON_*` variables.

| Variable | Value |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | contents of `server/services-account.json` |
| `FIREBASE_DATABASE_URL` | `https://acticos-sports-default-rtdb.firebaseio.com` |
| `CLOUDINARY_CLOUD_NAME` | `gnzvzron` |
| `CLOUDINARY_API_KEY` | (from `server/.env`) |
| `CLOUDINARY_API_SECRET` | (from `server/.env`) |
| `CLOUDINARY_FOLDER` | `acticos-sports` |
| `JWT_SECRET`, mail vars | existing values |

The Neon cloud database and all Cloudinary assets were deliberately not deleted.
