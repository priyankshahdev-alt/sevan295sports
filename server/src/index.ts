import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";

import { adminStatsRoutes } from "./routes/admin-stats.js";
import { auditRoutes } from "./routes/audit.js";
import { authRoutes } from "./routes/auth.js";
import { chatRoutes } from "./routes/chat.js";
import { contactRoutes } from "./routes/contact.js";
import { eventRoutes } from "./routes/events.js";
import { feeRoutes } from "./routes/fees.js";
import { leagueRoutes } from "./routes/leagues.js";
import { matchRoutes } from "./routes/matches.js";
import { mediaRoutes } from "./routes/media.js";
import { newsRoutes } from "./routes/news.js";
import { playerRoutes } from "./routes/players.js";
import { profileRoutes } from "./routes/profile.js";
import { realtimeRoutes } from "./routes/realtime.js";
import { schedulingRoutes } from "./routes/scheduling.js";
import { settingsRoutes } from "./routes/settings.js";
import { standingsRoutes } from "./routes/standings.js";
import { teamRoutes } from "./routes/teams.js";
import { tournamentRoutes } from "./routes/tournaments.js";
import { userRoutes } from "./routes/users.js";
import { venueRoutes } from "./routes/venues.js";
import { verifyRoutes } from "./routes/verify.js";
import { getFirebaseSetupStatus } from "./lib/firebase.js";
import type { AppEnv } from "./types.js";

const app = new Hono<AppEnv>();

app.use("*", logger());
app.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  // Admin-managed data must never be served from a browser/CDN cache: a
  // deleted tournament has to disappear on the very next request. Player
  // photos are immutable binary responses and may be cached separately.
  const isImmutableImage = /^\/api\/(players\/[^/]+\/photo|media\/[^/]+\/image|news\/[^/]+\/image)$/.test(c.req.path);
  if (!isImmutableImage) {
    c.header("Cache-Control", "no-store, max-age=0");
    c.header("Pragma", "no-cache");
  }
});
app.use(
  "*",
  cors({
    // Reflect any origin so every frontend domain can call the API.
    // Replace this with an allowlist if the API should be origin-restricted.
    origin: (origin) => origin ?? "*",
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  }),
);

app.get("/api/health", (c) => {
  const firebase = getFirebaseSetupStatus();
  return c.json({
    success: true,
    data: {
      status: "ok",
      service: "seven295sports-api",
      firebase: {
        configured: firebase.configured,
        authMode: firebase.authMode,
        ...(firebase.error ? { error: firebase.error } : {}),
      },
      time: new Date().toISOString(),
    },
  });
});

app.route("/api/auth", authRoutes);
app.route("/api/chat", chatRoutes);
app.route("/api/tournaments", tournamentRoutes);
app.route("/api/leagues", leagueRoutes);
app.route("/api/teams", teamRoutes);
app.route("/api/players", playerRoutes);
app.route("/api/profile", profileRoutes);
app.route("/api/venues", venueRoutes);
app.route("/api/matches", matchRoutes);
app.route("/api/scheduling", schedulingRoutes);
app.route("/api/news", newsRoutes);
app.route("/api/events", eventRoutes);
app.route("/api/media", mediaRoutes);
app.route("/api/settings", settingsRoutes);
app.route("/api/fees", feeRoutes);
app.route("/api/contact", contactRoutes);
app.route("/api/admin/stats", adminStatsRoutes);
app.route("/api/realtime", realtimeRoutes);
app.route("/api/standings", standingsRoutes);
app.route("/api/users", userRoutes);
app.route("/api/verify", verifyRoutes);
app.route("/api/audit-logs", auditRoutes);

app.notFound((c) => c.json({ success: false, error: { message: "Route not found" } }, 404));

app.onError((error, c) => {
  console.error(error);
  return c.json({ success: false, error: { message: "Internal server error" } }, 500);
});

export { app as apiApp };
