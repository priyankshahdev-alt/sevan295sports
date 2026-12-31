import type { IncomingMessage, ServerResponse } from "node:http";

import { apiApp } from "./index.js";
import { getServerBindings } from "./env.js";
import { getFirebaseSetupStatus } from "./lib/firebase.js";

/**
 * Vercel's Node.js runtime hands us a Node `IncomingMessage`/`ServerResponse`
 * pair, while the API is built as a standard Web `Request`/`Response` Hono app.
 * This adapter bridges the two without pulling in Express.
 */
type VercelRequest = IncomingMessage & {
  body?: unknown;
};

// Fail fast on cold start if Firebase credentials are missing; the API cannot
// serve any request without them.
const setup = getFirebaseSetupStatus();
if (!setup.configured) {
  console.error(
    `[api] Firebase is not configured (${setup.error ?? setup.authMode}). Set FIREBASE_SERVICE_ACCOUNT (JSON or base64) and FIREBASE_DATABASE_URL.`,
  );
}

function firstHeader(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function toWebRequest(req: VercelRequest): Promise<Request> {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else {
      headers.set(key, value);
    }
  }

  const protocol = firstHeader(req.headers["x-forwarded-proto"])?.split(",")[0]?.trim() || "https";
  const host = firstHeader(req.headers["host"]) || firstHeader(req.headers["x-forwarded-host"]) || "localhost";
  const url = new URL(req.url || "/", `${protocol}://${host}`);

  return new Request(url, {
    method: req.method,
    headers,
    body: await readBody(req),
    duplex: "half",
  } as RequestInit);
}

async function readBody(req: VercelRequest): Promise<Buffer | string | undefined> {
  if (req.method === "GET" || req.method === "HEAD") return undefined;

  // Vercel may parse JSON/form bodies before invoking the function.
  if (Buffer.isBuffer(req.body)) return req.body.length > 0 ? req.body : undefined;
  if (typeof req.body === "string") return req.body.length > 0 ? req.body : undefined;
  if (req.body !== undefined && req.body !== null) return JSON.stringify(req.body);

  const chunks: Buffer[] = [];
  let read = false;
  // A parsed body leaves the stream empty; reading it here still resolves.
  for await (const chunk of req) {
    read = true;
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return read ? Buffer.concat(chunks) : undefined;
}

export async function handler(req: VercelRequest, res: ServerResponse): Promise<void> {
  try {
    const request = await toWebRequest(req);
    const response = await apiApp.fetch(request, getServerBindings());

    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      const name = key.toLowerCase();
      if (name !== "content-length" && name !== "connection" && name !== "transfer-encoding") {
        res.setHeader(key, value);
      }
    });

    if (response.status === 204 || response.status === 304) {
      res.end();
      return;
    }

    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error("[api] request failed", error);
    if (res.headersSent) {
      res.end();
      return;
    }
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ success: false, error: { message: "Internal server error" } }));
  }
}

export default handler;
