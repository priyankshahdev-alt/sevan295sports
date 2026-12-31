export type { Db } from "./rtdb.js";

/**
 * The API runs on Firebase Realtime Database. `createDb` returns the RTDB
 * adapter, which implements the same builder surface the routes use today, so
 * no route or middleware file changes are required.
 */
export { createDb } from "./rtdb.js";
