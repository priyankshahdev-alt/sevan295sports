import { serverConfig } from "./config.js";
import type { Bindings } from "./types.js";

const DEV_JWT_SECRET = "seven295-dev-secret-change-me";

/**
 * Fail fast when the API is running in production without a real signing key.
 * Called by both the long-running server and the Vercel function entry.
 */
export function assertSecureConfig(): void {
  if (
    serverConfig.environment === "production" &&
    (!process.env.JWT_SECRET || serverConfig.jwtSecret === DEV_JWT_SECRET || serverConfig.jwtSecret.length < 32)
  ) {
    throw new Error("Refusing to start in production without a strong JWT_SECRET (min 32 chars).");
  }
}

/**
 * Build the Hono binding object from the loaded server configuration.
 * `DB` is a small marker object: the RTDB adapter gets its Firebase app from
 * `src/lib/firebase.ts`.
 */
export function createBindings(): Bindings {
  return {
    DB: RTDB_BINDING,
    JWT_SECRET: serverConfig.jwtSecret,
    ENVIRONMENT: serverConfig.environment,
    RESEND_API_KEY: serverConfig.resendApiKey,
    BREVO_API_KEY: serverConfig.brevoApiKey,
    EMAIL_WEBHOOK_URL: serverConfig.emailWebhookUrl,
    SMTP_HOST: serverConfig.smtpHost,
    SMTP_PORT: serverConfig.smtpPort,
    SMTP_USER: serverConfig.smtpUser,
    SMTP_PASS: serverConfig.smtpPass,
    GMAIL_USER: serverConfig.gmailUser,
    GMAIL_APP_PASSWORD: serverConfig.gmailAppPassword,
    MAIL_FROM: serverConfig.mailFrom,
    CONTACT_NOTIFY_EMAIL: serverConfig.contactNotifyEmail,
  };
}

/** Marker passed as `c.env.DB`; createDb ignores it. */
export const RTDB_BINDING = Symbol("rtdb") as never;

let cachedBindings: Bindings | undefined;

/**
 * Serverless entry point helper. The module stays warm between invocations, so
 * bindings are created once per function instance.
 */
export function getServerBindings(): Bindings {
  if (cachedBindings) return cachedBindings;
  assertSecureConfig();
  cachedBindings = createBindings();
  return cachedBindings;
}
