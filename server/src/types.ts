import type { Pool } from "pg";

export type AiBinding = {
  run(model: string, inputs: Record<string, unknown>): Promise<unknown>;
};

export type Bindings = {
  DB: Pool;
  AI?: AiBinding;
  JWT_SECRET: string;
  ENVIRONMENT?: string;
  RESEND_API_KEY?: string;
  BREVO_API_KEY?: string;
  EMAIL_WEBHOOK_URL?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  GMAIL_USER?: string;
  GMAIL_APP_PASSWORD?: string;
  MAIL_FROM?: string;
  CONTACT_NOTIFY_EMAIL?: string;
  NEON_REALTIME_URL?: string;
  NEON_REALTIME_SECRET?: string;
  NEON_REALTIME_DATABASE?: string;
};

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  roles: string[];
};

export type AppEnv = {
  Bindings: Bindings;
  Variables: {
    user: AuthUser;
  };
};
