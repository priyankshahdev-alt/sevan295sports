import { serverConfig } from "../config.js";
import { getRtdb } from "../lib/firebase.js";

const command = process.argv[2] ?? "seed";

try {
  if (command === "seed") {
    const { seedFirebase } = await import("./seed-rtdb.js");
    // Never force-overwrite existing rows: admin edits and passwords stay intact.
    const seeded = await seedFirebase(false);
    console.log(seeded ? "Firebase seeded." : "Seed skipped.");
  } else if (command === "check") {
    const db = getRtdb();
    if (!db) throw new Error("Firebase is not configured.");
    const snap = await db.ref("tables/users").limitToFirst(1).get();
    console.log({ database: serverConfig.firebaseDatabaseUrl, reachable: true, hasUsers: snap.exists() });
  } else {
    console.error(`Unknown command "${command}". Use "seed" or "check".`);
    process.exitCode = 1;
  }
} finally {
  const db = getRtdb();
  if (db) db.goOffline();
  setTimeout(() => process.exit(process.exitCode ?? 0), 50);
}
