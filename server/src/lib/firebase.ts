import { existsSync, readFileSync } from "node:fs";

import {
  applicationDefault,
  cert,
  deleteApp,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from "firebase-admin/app";
import { getDatabase, type Database } from "firebase-admin/database";

import { serverConfig } from "../config.js";

export type FirebaseSetupStatus = {
  configured: boolean;
  databaseUrl: string;
  serviceAccountPath: string;
  serviceAccountEmail?: string;
  authMode: "service-account-env" | "service-account-file" | "application-default" | "none";
  warning?: string;
  error?: string;
};

const APP_NAME = "acticos-firebase";

let app: App | null = null;
let initError: string | null = null;
let envCredentialWarning: string | null = null;
let serviceAccountEmail: string | undefined;

type ServiceAccountJson = {
  project_id?: string;
  client_email?: string;
  private_key?: string;
  projectId?: string;
  clientEmail?: string;
  privateKey?: string;
};

function toServiceAccount(parsed: ServiceAccountJson): ServiceAccount {
  const projectId = parsed.projectId ?? parsed.project_id;
  const clientEmail = parsed.clientEmail ?? parsed.client_email;
  const rawPrivateKey = parsed.privateKey ?? parsed.private_key;
  const privateKey = rawPrivateKey?.replace(/\\n/g, "\n");
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error("Firebase service account JSON is missing project_id, client_email, or private_key.");
  }
  return { projectId, clientEmail, privateKey };
}

function parseServiceAccountFromEnv(): ServiceAccount | null {
  let raw = serverConfig.firebaseServiceAccount?.trim();
  if (!raw) return null;

  if ((raw.startsWith("'") && raw.endsWith("'")) || (raw.startsWith('"') && raw.endsWith('"'))) {
    raw = raw.slice(1, -1).trim();
  }

  const candidates = [raw];
  if (!raw.startsWith("{")) {
    try {
      candidates.push(Buffer.from(raw, "base64").toString("utf8"));
    } catch {
      // Not base64; ignore and fall back to the service account file.
    }
  }

  for (const candidate of candidates) {
    try {
      if (!candidate.trim().startsWith("{")) continue;
      return toServiceAccount(JSON.parse(candidate) as ServiceAccountJson);
    } catch {
      // Try the next representation before giving up.
    }
  }

  envCredentialWarning =
    "FIREBASE_SERVICE_ACCOUNT is not a service account JSON; falling back to FIREBASE_SERVICE_ACCOUNT_PATH.";
  return null;
}

function parseServiceAccountFromFile(): ServiceAccount | null {
  if (!existsSync(serverConfig.firebaseServiceAccountPath)) return null;
  return toServiceAccount(JSON.parse(readFileSync(serverConfig.firebaseServiceAccountPath, "utf8")) as ServiceAccountJson);
}

function hasApplicationDefaultCredentials(): boolean {
  return Boolean(
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      process.env.GCLOUD_PROJECT ||
      process.env.GOOGLE_CLOUD_PROJECT,
  );
}

/**
 * Lazily initializes the Firebase Admin app. Returns null (instead of crashing
 * the API) while credentials are still being configured.
 */
export function getFirebaseAdmin(): App | null {
  if (app) return app;
  if (initError) return null;

  try {
    const existing = getApps().find((candidate) => candidate.name === APP_NAME);
    if (existing) {
      app = existing;
      return app;
    }

    const serviceAccount = parseServiceAccountFromEnv() ?? parseServiceAccountFromFile();
    if (!serviceAccount && !hasApplicationDefaultCredentials()) return null;
    if (serviceAccount) serviceAccountEmail = serviceAccount.clientEmail;

    app = initializeApp(
      {
        credential: serviceAccount ? cert(serviceAccount) : applicationDefault(),
        databaseURL: serverConfig.firebaseDatabaseUrl,
      },
      APP_NAME,
    );
    return app;
  } catch (error) {
    initError = error instanceof Error ? error.message : String(error);
    return null;
  }
}

export function getRtdb(): Database | null {
  const firebaseApp = getFirebaseAdmin();
  return firebaseApp ? getDatabase(firebaseApp) : null;
}

export function getFirebaseSetupStatus(): FirebaseSetupStatus {
  const databaseUrl = serverConfig.firebaseDatabaseUrl;
  let authMode: FirebaseSetupStatus["authMode"] = "none";

  if (serverConfig.firebaseServiceAccount?.trim()) authMode = "service-account-env";
  else if (existsSync(serverConfig.firebaseServiceAccountPath)) authMode = "service-account-file";
  else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) authMode = "application-default";

  const firebaseApp = getFirebaseAdmin();
  return {
    configured: Boolean(firebaseApp),
    databaseUrl,
    serviceAccountPath: serverConfig.firebaseServiceAccountPath,
    ...(serviceAccountEmail ? { serviceAccountEmail } : {}),
    authMode: firebaseApp ? authMode : "none",
    ...(envCredentialWarning ? { warning: envCredentialWarning } : {}),
    ...(initError ? { error: initError } : {}),
  };
}

/**
 * Verifies real read/write/delete access to the Realtime Database by using a
 * short-lived probe node. Does not touch any application data.
 */
export async function probeFirebase(): Promise<{ ok: true; databaseUrl: string } | { ok: false; error: string }> {
  const firebaseApp = getFirebaseAdmin();
  const db = firebaseApp ? getDatabase(firebaseApp) : null;
  if (!firebaseApp || !db) {
    const status = getFirebaseSetupStatus();
    return { ok: false, error: status.error ?? "Firebase service account credentials are not configured." };
  }

  const closeConnection = async () => {
    try {
      db.goOffline();
      await deleteApp(firebaseApp);
    } catch {
      // Ignore cleanup errors.
    }
    if (app === firebaseApp) app = null;
  };

  const withTimeout = <T>(work: Promise<T>): Promise<T> => {
    work.catch(() => undefined);
    return Promise.race([
      work,
      new Promise<T>((_, reject) => setTimeout(() => reject(new Error("Firebase probe timed out after 15s.")), 15_000)),
    ]);
  };

  const probeRef = db.ref("_setup/probe");
  try {
    const timestamp = new Date().toISOString();
    await withTimeout(probeRef.set({ timestamp, pid: process.pid }));
    const snapshot = await withTimeout(probeRef.get());
    if (snapshot.val()?.timestamp !== timestamp) {
      await closeConnection();
      return { ok: false, error: "Firebase probe write could not be read back." };
    }
    await withTimeout(probeRef.remove());
    await closeConnection();
    return { ok: true, databaseUrl: serverConfig.firebaseDatabaseUrl };
  } catch (error) {
    await closeConnection();
    const message = error instanceof Error ? error.message : String(error);
    const iamHint = serviceAccountEmail
      ? ` Grant the Editor or "Firebase Realtime Database Admin" (roles/firebasedatabase.admin) IAM role to ${serviceAccountEmail} in Google Cloud Console → IAM & Admin, then re-run setup:verify.`
      : "";
    return { ok: false, error: `${message}.${iamHint}` };
  }
}
