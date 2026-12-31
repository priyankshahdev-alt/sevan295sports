import { existsSync } from "node:fs";
import { resolve } from "node:path";

import dotenv from "dotenv";

// `process.cwd()` is the server directory for `npm run dev`, `tsx`, and the
// Vercel Node.js runtime. It keeps this module free of `import.meta.url`, which
// is not available when the deployed function is emitted as CommonJS.
const serverRoot = process.cwd();

// Workspace-level .env.local is loaded first for shared local values.
// Server-specific values in server/.env take precedence when both exist.
dotenv.config({ path: resolve(serverRoot, "..", ".env.local") });
dotenv.config({ path: resolve(serverRoot, ".env"), override: true });

export const serverConfig = {
  serverRoot,
  port: Number(process.env.PORT ?? 8790),
  jwtSecret: process.env.JWT_SECRET ?? "seven295-dev-secret-change-me",
  environment: process.env.NODE_ENV ?? "development",
  autoSeed: process.env.AUTO_SEED !== "false",
  resendApiKey: process.env.RESEND_API_KEY,
  brevoApiKey: process.env.BREVO_API_KEY,
  emailWebhookUrl: process.env.EMAIL_WEBHOOK_URL,
  smtpHost: process.env.SMTP_HOST,
  smtpPort: process.env.SMTP_PORT,
  smtpUser: process.env.SMTP_USER,
  smtpPass: process.env.SMTP_PASS,
  gmailUser: process.env.GMAIL_USER,
  gmailAppPassword: process.env.GMAIL_APP_PASSWORD,
  mailFrom: process.env.MAIL_FROM,
  contactNotifyEmail: process.env.CONTACT_NOTIFY_EMAIL?.trim() || "acticossportsandevents@gmail.com",

  // Firebase Realtime Database (application datastore).
  // The service account can be supplied as JSON in FIREBASE_SERVICE_ACCOUNT
  // or as a file at FIREBASE_SERVICE_ACCOUNT_PATH (defaults to server/services-account.json
  // or server/service-account.json if present).
  firebaseDatabaseUrl: process.env.FIREBASE_DATABASE_URL ?? "https://acticos-sports-default-rtdb.firebaseio.com",
  firebaseServiceAccount: process.env.FIREBASE_SERVICE_ACCOUNT,
  firebaseServiceAccountPath:
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH ??
    [
      resolve(serverRoot, "services-account.json"),
      resolve(serverRoot, "service-account.json"),
    ].find((candidate) => existsSync(candidate)) ??
    resolve(serverRoot, "services-account.json"),

  // Cloudinary (holds migrated and newly uploaded images; RTDB stores only the URLs).
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME,
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY,
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET,
  cloudinaryFolder: process.env.CLOUDINARY_FOLDER ?? "acticos-sports",
};
