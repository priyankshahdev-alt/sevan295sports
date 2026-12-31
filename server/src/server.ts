import { createServer } from "node:http";

import express, { type Request as ExpressRequest, type Response as ExpressResponse } from "express";

import { serverConfig } from "./config.js";
import { assertSecureConfig, createBindings } from "./env.js";
import { apiApp } from "./index.js";
import { probeFirebase, getFirebaseSetupStatus } from "./lib/firebase.js";

try {
  assertSecureConfig();
} catch (error) {
  console.error(`[api] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

// Startup check: the API needs Firebase RTDB read/write access.
const status = getFirebaseSetupStatus();
if (!status.configured) {
  console.error(
    `[api] Firebase is not configured (${status.error ?? status.authMode}). Add FIREBASE_SERVICE_ACCOUNT / FIREBASE_SERVICE_ACCOUNT_PATH.`,
  );
  process.exit(1);
}

const probe = await probeFirebase();
if (!probe.ok) {
  console.error("[api] Firebase Realtime Database is not reachable:", probe.error);
  process.exit(1);
}

if (serverConfig.autoSeed) {
  const { seedFirebase } = await import("./db/seed-rtdb.js");
  const seeded = await seedFirebase();
  if (seeded) console.log("[api] Seeded base roles, accounts and venues into Firebase.");
}

const env = createBindings();

const app = express();
app.disable("x-powered-by");
app.use(express.raw({ type: () => true, limit: "12mb" }));

function toWebRequest(req: ExpressRequest): Request {
  const host = req.get("host") ?? `localhost:${serverConfig.port}`;
  const url = new URL(req.originalUrl, `${req.protocol}://${host}`);
  const headers = new Headers();

  for (const [key, value] of Object.entries(req.headers)) {
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else if (value !== undefined) {
      headers.set(key, value);
    }
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody && Buffer.isBuffer(req.body) && req.body.length > 0 ? req.body : undefined;

  return new Request(url, {
    method: req.method,
    headers,
    body,
    duplex: "half",
  } as RequestInit);
}

async function sendWebResponse(res: ExpressResponse, response: Response) {
  res.status(response.status);
  response.headers.forEach((value, key) => {
    if (key.toLowerCase() !== "content-length") res.setHeader(key, value);
  });

  if (response.status === 204 || response.status === 304) {
    res.end();
    return;
  }

  res.send(Buffer.from(await response.arrayBuffer()));
}

app.use(async (req, res) => {
  try {
    const request = toWebRequest(req);
    const context = {
      waitUntil: () => undefined,
      passThroughOnException: () => undefined,
    } as unknown as ExecutionContext;
    const response = await apiApp.fetch(request, env, context as never);
    await sendWebResponse(res, response);
  } catch (error) {
    console.error("[api] request failed", error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: { message: "Internal server error" } });
    }
  }
});

const server = createServer(app);

server.listen(serverConfig.port, () => {
  console.log(`[api] Express server running at http://localhost:${serverConfig.port}`);
  console.log("[api] Database: Firebase Realtime Database");
  console.log(`[api] Firebase: ${serverConfig.firebaseDatabaseUrl}`);
});
