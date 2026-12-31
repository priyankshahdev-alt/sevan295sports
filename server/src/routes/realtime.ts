import { desc, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";

import { createDb } from "../db/client.js";
import { matches, pointsTable, realtimeSmoke, teams } from "../db/schema.js";
import { rateLimit } from "../middleware/rate-limit.js";
import type { AppEnv } from "../types.js";

export const realtimeRoutes = new Hono<AppEnv>();

const sealRateLimit = rateLimit({ prefix: "realtime-seal", max: 180, windowMs: 60_000 });

/**
 * Direct RTDB reads expose the same response shapes (`rows`, `count`) the
 * client consumed before, backed by the same Firebase database the API writes
 * to so these endpoints stay consistent with the rest of the API.
 */
realtimeRoutes.post("/live", sealRateLimit, async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db
    .select({
      id: matches.id,
      status: matches.status,
      scheduledAt: matches.scheduledAt,
      title: matches.title,
      homeTeamId: matches.homeTeamId,
      awayTeamId: matches.awayTeamId,
      createdAt: matches.createdAt,
    })
    .from(matches)
    .where(inArray(matches.status, ["live", "upcoming"]))
    .orderBy(desc(matches.scheduledAt))
    .limit(50)
    .execute();

  const data = rows.map((row) => ({
    id: row.id,
    status: row.status,
    scheduled_at: row.scheduledAt,
    title: row.title,
    home_team_id: row.homeTeamId,
    away_team_id: row.awayTeamId,
    created_at: row.createdAt,
  }));

  return c.json({ success: true, data: { rows: data, count: data.length } });
});

realtimeRoutes.post("/tournaments/:id/standings", sealRateLimit, async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db
    .select({
      id: pointsTable.id,
      tournamentId: pointsTable.tournamentId,
      teamId: pointsTable.teamId,
      played: pointsTable.played,
      won: pointsTable.won,
      lost: pointsTable.lost,
      tied: pointsTable.tied,
      noResult: pointsTable.noResult,
      points: pointsTable.points,
      nrr: pointsTable.nrr,
      teamName: teams.name,
      teamShort: teams.shortName,
    })
    .from(pointsTable)
    .innerJoin(teams, eq(pointsTable.teamId, teams.id))
    .where(eq(pointsTable.tournamentId, c.req.param("id")))
    .orderBy(desc(pointsTable.points), desc(pointsTable.nrr))
    .execute();

  const data = rows.map((row) => ({
    id: row.id,
    tournament_id: row.tournamentId,
    team_id: row.teamId,
    team_name: row.teamName,
    team_short: row.teamShort,
    played: row.played,
    won: row.won,
    lost: row.lost,
    tied: row.tied,
    no_result: row.noResult,
    points: row.points,
    nrr: row.nrr,
  }));

  return c.json({ success: true, data: { rows: data, count: data.length } });
});

realtimeRoutes.post("/smoke", sealRateLimit, async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db.select().from(realtimeSmoke).orderBy(desc(realtimeSmoke.createdAt)).limit(20).execute();
  const data = rows.map((row) => ({ id: row.id, message: row.message, created_at: row.createdAt }));
  return c.json({ success: true, data: { rows: data, count: data.length } });
});
