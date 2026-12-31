import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { serverConfig } from "../src/config.js";
import { getFirebaseAdmin } from "../src/lib/firebase.js";

const repoRoot = resolve(serverConfig.serverRoot, "..");
const rulesPath = resolve(repoRoot, "database.rules.json");

async function main() {
  const rules = readFileSync(rulesPath, "utf8");
  const firebaseApp = getFirebaseAdmin();
  if (!firebaseApp?.options.credential) {
    throw new Error("Firebase Admin credentials are not configured.");
  }

  const token = await firebaseApp.options.credential.getAccessToken();
  if (!token?.access_token) {
    throw new Error("Could not obtain a Google OAuth2 access token for RTDB rules deployment.");
  }

  const base = firebaseApp.options.databaseURL?.replace(/\/+$/, "");
  if (!base) throw new Error("FIREBASE_DATABASE_URL is not configured.");

  const auth = `?access_token=${encodeURIComponent(token.access_token)}`;
  const put = await fetch(`${base}/.settings/rules.json${auth}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: rules,
  });
  const putBody = await put.text();
  if (!put.ok) {
    throw new Error(`Failed to apply RTDB rules (${put.status}): ${putBody}`);
  }

  const check = await fetch(`${base}/.settings/rules.json${auth}`);
  const current = await check.text();
  if (!check.ok || !current.includes('".read": false') || !current.includes('".write": false')) {
    throw new Error(`Rules readback did not match (${check.status}): ${current}`);
  }

  console.log("Applied database.rules.json to", base);
  console.log("Verified readback:");
  console.log(current.trim());
  setTimeout(() => process.exit(0), 50);
}

await main();
