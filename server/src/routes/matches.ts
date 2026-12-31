import { zValidator } from "@hono/zod-validator";
import { and, desc, eq, getTableColumns, inArray, isNull, like, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { Hono } from "hono";

import { createDb } from "../db/client.js";
import type { Db } from "../db/client.js";
import { matches, teamBlackoutDates, teams, tournaments, venues } from "../db/schema.js";
import { logAudit } from "../lib/audit.js";
import { scheduleDateKey, scheduleTimeMinutes } from "../lib/blackout.js";
import { matchCreateSchema, matchImportSchema, matchUpdateSchema } from "../lib/schemas.js";
import { ADMIN_ROLES, requireAuth, requireRoles } from "../middleware/auth.js";
import type { AppEnv } from "../types.js";

export const matchRoutes = new Hono<AppEnv>();

const homeTeams = alias(teams, "home_teams");
const awayTeams = alias(teams, "away_teams");

function matchSelection() {
  return {
    ...getTableColumns(matches),
    homeTeamName: homeTeams.name,
    homeTeamShort: homeTeams.shortName,
    awayTeamName: awayTeams.name,
    awayTeamShort: awayTeams.shortName,
    venueName: venues.name,
    venueCity: venues.city,
  };
}

export type ScheduleIssue = {
  type: "blackout" | "max_matches" | "repeat_opponent" | "ground" | "same_day";
  message: string;
  teamId?: string;
  teamName?: string;
  date?: string;
  reason?: string | null;
};

type ScheduleCheckInput = {
  matchId?: string;
  tournamentId: string | null | undefined;
  entryType: string | null | undefined;
  homeTeamId: string | null | undefined;
  awayTeamId: string | null | undefined;
  scheduledAt: string | null | undefined;
  location: string | null | undefined;
  venueId: string | null | undefined;
};

function normalizeGround(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Collects every reason a team cannot be scheduled for this fixture:
 * blackout dates, the tournament's per-team match limit, and a team already
 * playing at a different ground on the same day.
 */
export async function collectScheduleIssues(
  db: Db,
  input: ScheduleCheckInput,
  teamList: { id: string; name: string }[],
): Promise<{ dateKey: string | null; issues: ScheduleIssue[] }> {
  const dateKey = scheduleDateKey(input.scheduledAt);
  const ids = [...new Set([input.homeTeamId, input.awayTeamId].filter((id): id is string => Boolean(id)))];
  const issues: ScheduleIssue[] = [];
  if (ids.length === 0) return { dateKey, issues };

  const nameOf = (id: string) => teamList.find((team) => team.id === id)?.name ?? "Team";

  // 1. Captain/admin declared blackout dates. A null tournament applies to
  // every tournament; a scoped row only blocks that tournament.
  if (dateKey) {
    const scope = input.tournamentId
      ? or(isNull(teamBlackoutDates.tournamentId), eq(teamBlackoutDates.tournamentId, input.tournamentId))
      : isNull(teamBlackoutDates.tournamentId);

    const blackouts = await db
      .select({
        teamId: teamBlackoutDates.teamId,
        teamName: teams.name,
        date: teamBlackoutDates.date,
        reason: teamBlackoutDates.reason,
      })
      .from(teamBlackoutDates)
      .innerJoin(teams, eq(teamBlackoutDates.teamId, teams.id))
      .where(and(inArray(teamBlackoutDates.teamId, ids), eq(teamBlackoutDates.date, dateKey), scope))
      .execute();

    for (const row of blackouts) {
      issues.push({
        type: "blackout",
        teamId: row.teamId,
        teamName: row.teamName,
        date: row.date,
        reason: row.reason,
        message: `${row.teamName} has a blackout date on ${dateKey} and cannot play that day.`,
      });
    }
  }

  const tournament = input.tournamentId
    ? await db
        .select({
          id: tournaments.id,
          name: tournaments.name,
          maxMatchesPerTeam: tournaments.maxMatchesPerTeam,
          allowRepeatedOpponents: tournaments.allowRepeatedOpponents,
          matchDurationMinutes: tournaments.matchDurationMinutes,
          slotGapMinutes: tournaments.slotGapMinutes,
        })
        .from(tournaments)
        .where(eq(tournaments.id, input.tournamentId))
        .limit(1)
        .then((rows) => rows[0])
    : undefined;

  // 2. Tournament match rules only apply to competitive match entries.
  if (input.tournamentId && input.entryType === "match") {
    if (tournament && tournament.maxMatchesPerTeam > 0) {
      const existing = await db
        .select({ homeTeamId: matches.homeTeamId, awayTeamId: matches.awayTeamId })
        .from(matches)
        .where(
          and(
            eq(matches.tournamentId, tournament.id),
            eq(matches.entryType, "match"),
            ne(matches.status, "cancelled"),
            input.matchId ? ne(matches.id, input.matchId) : undefined,
            or(inArray(matches.homeTeamId, ids), inArray(matches.awayTeamId, ids)),
          ),
        )
        .execute();

      for (const id of ids) {
        const count = existing.filter((row) => row.homeTeamId === id || row.awayTeamId === id).length;
        if (count >= tournament.maxMatchesPerTeam) {
          issues.push({
            type: "max_matches",
            teamId: id,
            teamName: nameOf(id),
            message: `${nameOf(id)} already has ${count} ${count === 1 ? "match" : "matches"} in ${
              tournament.name
            }; this tournament allows ${tournament.maxMatchesPerTeam} per team.`,
          });
        }
      }
    }

    // Repeated opponents are only allowed when the tournament enables them.
    if (tournament && !tournament.allowRepeatedOpponents && input.homeTeamId && input.awayTeamId) {
      const repeat = await db
        .select({ id: matches.id })
        .from(matches)
        .where(
          and(
            eq(matches.tournamentId, tournament.id),
            eq(matches.entryType, "match"),
            ne(matches.status, "cancelled"),
            input.matchId ? ne(matches.id, input.matchId) : undefined,
            or(
              and(
                eq(matches.homeTeamId, input.homeTeamId),
                eq(matches.awayTeamId, input.awayTeamId),
              ),
              and(
                eq(matches.homeTeamId, input.awayTeamId),
                eq(matches.awayTeamId, input.homeTeamId),
              ),
            ),
          ),
        )
        .limit(1)
        .then((rows) => rows[0]);

      if (repeat) {
        issues.push({
          type: "repeat_opponent",
          message: `${nameOf(input.homeTeamId)} and ${nameOf(
            input.awayTeamId,
          )} have already played each other in ${tournament.name}; this tournament does not allow repeated opponents.`,
        });
      }
    }
  }

  // 3. A team can play at most one match per calendar day, across all
  // tournaments and grounds. This also blocks switching grounds on the same day.
  if (dateKey) {
    const existing = await db
      .select({
        homeTeamId: matches.homeTeamId,
        awayTeamId: matches.awayTeamId,
        location: matches.location,
        venueName: venues.name,
      })
      .from(matches)
      .leftJoin(venues, eq(matches.venueId, venues.id))
      .where(
        and(
          like(matches.scheduledAt, `${dateKey}%`),
          ne(matches.status, "cancelled"),
          input.matchId ? ne(matches.id, input.matchId) : undefined,
          or(inArray(matches.homeTeamId, ids), inArray(matches.awayTeamId, ids)),
        ),
      )
      .execute();

    const reported = new Set<string>();
    for (const row of existing) {
      const existingGroundLabel = (row.location ?? "").trim() || (row.venueName ?? "").trim();
      const involved = ids.filter((id) => row.homeTeamId === id || row.awayTeamId === id);
      for (const id of involved) {
        if (reported.has(id)) continue;
        reported.add(id);
        issues.push({
          type: "same_day",
          teamId: id,
          teamName: nameOf(id),
          date: dateKey,
          message: `${nameOf(id)} already has a match on ${dateKey}${
            existingGroundLabel ? ` at ${existingGroundLabel}` : ""
          }; a team cannot play more than one match on the same day.`,
        });
      }
    }
  }

  // 4. A ground cannot host overlapping matches and needs the configured gap.
  if (dateKey) {
    let newGround = normalizeGround(input.location);
    let newGroundLabel = (input.location ?? "").trim();
    if (!newGround && input.venueId) {
      const venue = await db
        .select({ name: venues.name })
        .from(venues)
        .where(eq(venues.id, input.venueId))
        .limit(1)
        .then((rows) => rows[0]);
      newGround = normalizeGround(venue?.name);
      newGroundLabel = (venue?.name ?? "").trim();
    }

    const newStart = scheduleTimeMinutes(input.scheduledAt);
    if (newGround && newStart !== null) {
      const duration = tournament?.matchDurationMinutes ?? 90;
      const gap = tournament?.slotGapMinutes ?? 30;
      const newEnd = newStart + duration;
      const sameGroundMatches = await db
        .select({
          scheduledAt: matches.scheduledAt,
          location: matches.location,
          venueName: venues.name,
        })
        .from(matches)
        .leftJoin(venues, eq(matches.venueId, venues.id))
        .where(
          and(
            like(matches.scheduledAt, `${dateKey}%`),
            ne(matches.status, "cancelled"),
            input.matchId ? ne(matches.id, input.matchId) : undefined,
          ),
        )
        .execute();

      for (const row of sameGroundMatches) {
        const existingGroundLabel = (row.location ?? "").trim() || (row.venueName ?? "").trim();
        if (normalizeGround(existingGroundLabel) !== newGround) continue;
        const existingStart = scheduleTimeMinutes(row.scheduledAt);
        if (existingStart === null) continue;
        const existingEnd = existingStart + (tournament?.matchDurationMinutes ?? 90);
        if (newStart < existingEnd + gap && newEnd + gap > existingStart) {
          issues.push({
            type: "ground",
            date: dateKey,
            message: `${newGroundLabel} already has a match around ${row.scheduledAt?.slice(11, 16) ?? "that time"} on ${dateKey}; keep at least a ${gap}-minute gap between matches at the same ground.`,
          });
        }
      }
    }
  }

  return { dateKey, issues };
}

matchRoutes.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const status = c.req.query("status");
  const tournamentId = c.req.query("tournamentId");

  const conditions = [];
  if (status) conditions.push(eq(matches.status, status));
  if (tournamentId) conditions.push(eq(matches.tournamentId, tournamentId));

  const rows = await db
    .select(matchSelection())
    .from(matches)
    .leftJoin(homeTeams, eq(matches.homeTeamId, homeTeams.id))
    .leftJoin(awayTeams, eq(matches.awayTeamId, awayTeams.id))
    .leftJoin(venues, eq(matches.venueId, venues.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(matches.scheduledAt))
    .execute();

  return c.json({ success: true, data: rows });
});

matchRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const db = createDb(c.env.DB);

  const match = await db
    .select(matchSelection())
    .from(matches)
    .leftJoin(homeTeams, eq(matches.homeTeamId, homeTeams.id))
    .leftJoin(awayTeams, eq(matches.awayTeamId, awayTeams.id))
    .leftJoin(venues, eq(matches.venueId, venues.id))
    .where(eq(matches.id, id))
    .limit(1).then((rows) => rows[0]);

  if (!match) {
    return c.json({ success: false, error: { message: "Match not found" } }, 404);
  }

  return c.json({ success: true, data: match });
});

matchRoutes.post(
  "/",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", matchCreateSchema),
  async (c) => {
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);
    const id = crypto.randomUUID();

    const teamIds = [...new Set([payload.homeTeamId, payload.awayTeamId].filter((id): id is string => Boolean(id)))];
    const teamList = teamIds.length
      ? await db.select({ id: teams.id, name: teams.name }).from(teams).where(inArray(teams.id, teamIds)).execute()
      : [];
    const { issues } = await collectScheduleIssues(
      db,
      {
        tournamentId: payload.tournamentId,
        entryType: payload.entryType,
        homeTeamId: payload.homeTeamId,
        awayTeamId: payload.awayTeamId,
        scheduledAt: payload.scheduledAt,
        location: payload.location,
        venueId: payload.venueId,
      },
      teamList,
    );

    if (issues.length > 0 && !payload.allowScheduleOverride) {
      return c.json(
        {
          success: false,
          error: {
            message: `Schedule conflict: ${issues.map((issue) => issue.message).join(" ")}`,
            conflicts: issues,
          },
        },
        409,
      );
    }

    const created = await db.transaction(async (tx) => {
      const t = tx as unknown as typeof db;
      const [match] = await t
        .insert(matches)
        .values({
          id,
          tournamentId: payload.tournamentId ?? null,
          homeTeamId: payload.homeTeamId ?? null,
          awayTeamId: payload.awayTeamId ?? null,
          venueId: payload.venueId ?? null,
          matchNumber: payload.matchNumber ?? null,
          title: payload.title?.trim() || null,
          entryType: payload.entryType,
          description: payload.description ?? null,
          location: payload.location ?? null,
          format: payload.format,
          status: payload.status,
          scheduledAt: payload.scheduledAt ?? null,
          startedAt: payload.startedAt ?? null,
          completedAt: payload.completedAt ?? null,
          tossWinnerTeamId: payload.tossWinnerTeamId ?? null,
          tossDecision: payload.tossDecision ?? null,
          resultText: payload.resultText ?? null,
          youtubeLiveUrl: payload.youtubeLiveUrl ?? null,
        })
        .returning();

      await logAudit(t, c.get("user").id, "create", "match", id, {
        title: payload.title,
        homeTeamId: payload.homeTeamId,
        awayTeamId: payload.awayTeamId,
      });
      return match;
    });
    return c.json({ success: true, data: created }, 201);
  },
);

matchRoutes.post(
  "/import",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", matchImportSchema),
  async (c) => {
    const { rows } = c.req.valid("json");
    const db = createDb(c.env.DB);
    const user = c.get("user");

    const result = await db.transaction(async (tx) => {
      const t = tx as unknown as typeof db;
      const teamIds = [
        ...new Set(rows.flatMap((row) => [row.homeTeamId, row.awayTeamId]).filter((id): id is string => Boolean(id))),
      ];
      const tournamentIds = [...new Set(rows.map((row) => row.tournamentId).filter((id): id is string => Boolean(id)))];
      const teamList = teamIds.length
        ? await t.select({ id: teams.id, name: teams.name }).from(teams).where(inArray(teams.id, teamIds)).execute()
        : [];
      const existingTournamentIds = tournamentIds.length
        ? await t
            .select({ id: tournaments.id })
            .from(tournaments)
            .where(inArray(tournaments.id, tournamentIds))
            .execute()
            .then((list) => new Set(list.map((item) => item.id)))
        : new Set<string>();
      const teamMap = new Map(teamList.map((team) => [team.id, team.name]));

      const results: {
        rowNumber: number;
        status: "created" | "skipped";
        id?: string;
        message?: string;
      }[] = [];
      const createdMatches: (typeof matches.$inferSelect)[] = [];

      for (const row of rows) {
        const skip = (message: string) => {
          results.push({ rowNumber: row.rowNumber, status: "skipped", message });
        };

        const homeId = row.homeTeamId || null;
        const awayId = row.awayTeamId || null;
        if (homeId && homeId === awayId) {
          skip("Team A and Team B must be different.");
          continue;
        }
        if ((homeId && !teamMap.has(homeId)) || (awayId && !teamMap.has(awayId))) {
          skip("One of the selected teams no longer exists.");
          continue;
        }
        if (row.tournamentId && !existingTournamentIds.has(row.tournamentId)) {
          skip("The selected tournament no longer exists.");
          continue;
        }
        if (row.entryType === "match" && (!homeId || !awayId)) {
          skip("A match needs both Team A and Team B.");
          continue;
        }
        if (!homeId && !awayId && !row.title?.trim()) {
          skip("Add both teams or a title for this entry.");
          continue;
        }

        const duplicateConditions = [
          row.tournamentId ? eq(matches.tournamentId, row.tournamentId) : isNull(matches.tournamentId),
          row.scheduledAt ? eq(matches.scheduledAt, row.scheduledAt) : isNull(matches.scheduledAt),
          ne(matches.status, "cancelled"),
        ];
        if (homeId && awayId) {
          duplicateConditions.push(
            or(
              and(eq(matches.homeTeamId, homeId), eq(matches.awayTeamId, awayId)),
              and(eq(matches.homeTeamId, awayId), eq(matches.awayTeamId, homeId)),
            )!,
          );
        } else {
          const singleId = homeId || awayId;
          if (singleId) {
            duplicateConditions.push(or(eq(matches.homeTeamId, singleId), eq(matches.awayTeamId, singleId))!);
          }
        }
        if (homeId || awayId) {
          const duplicate = await t
            .select({ id: matches.id })
            .from(matches)
            .where(and(...duplicateConditions))
            .limit(1)
            .then((list) => list[0]);
          if (duplicate) {
            skip("A matching fixture already exists.");
            continue;
          }
        }

        const { issues } = await collectScheduleIssues(
          t,
          {
            tournamentId: row.tournamentId,
            entryType: row.entryType,
            homeTeamId: homeId,
            awayTeamId: awayId,
            scheduledAt: row.scheduledAt,
            location: row.location,
            venueId: row.venueId,
          },
          teamList,
        );
        if (issues.length > 0) {
          skip(`Schedule conflict: ${issues.map((issue) => issue.message).join(" ")}`);
          continue;
        }

        const id = crypto.randomUUID();
        const [created] = await t
          .insert(matches)
          .values({
            id,
            tournamentId: row.tournamentId ?? null,
            homeTeamId: homeId,
            awayTeamId: awayId,
            venueId: row.venueId ?? null,
            matchNumber: row.matchNumber?.trim() || null,
            title: row.title?.trim() || null,
            entryType: row.entryType,
            description: row.description ?? null,
            location: row.location?.trim() || null,
            format: row.format,
            status: row.status,
            scheduledAt: row.scheduledAt ?? null,
            youtubeLiveUrl: row.youtubeLiveUrl ?? null,
          })
          .returning();

        await logAudit(t, user.id, "create", "match", id, {
          title: row.title,
          homeTeamId: homeId,
          awayTeamId: awayId,
          source: "excel-import",
          rowNumber: row.rowNumber,
        });
        createdMatches.push(created);
        results.push({ rowNumber: row.rowNumber, status: "created", id });
      }

      return { results, createdMatches };
    });

    const skipped = result.results.filter((item) => item.status === "skipped");
    return c.json({
      success: true,
      data: {
        created: result.createdMatches.length,
        skipped,
        results: result.results,
        matches: result.createdMatches,
      },
    });
  },
);

matchRoutes.patch(
  "/:id",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", matchUpdateSchema),
  async (c) => {
    const id = c.req.param("id");
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);

    const existing = await db.select().from(matches).where(eq(matches.id, id)).limit(1).then((rows) => rows[0]);
    if (!existing) {
      return c.json({ success: false, error: { message: "Match not found" } }, 404);
    }

    const nextHomeTeamId = payload.homeTeamId !== undefined ? payload.homeTeamId : existing.homeTeamId;
    const nextAwayTeamId = payload.awayTeamId !== undefined ? payload.awayTeamId : existing.awayTeamId;
    const nextTournamentId = payload.tournamentId !== undefined ? payload.tournamentId : existing.tournamentId;
    const nextScheduledAt = payload.scheduledAt !== undefined ? payload.scheduledAt : existing.scheduledAt;
    const nextLocation = payload.location !== undefined ? payload.location : existing.location;
    const nextVenueId = payload.venueId !== undefined ? payload.venueId : existing.venueId;

    const schedulingChanged = [
      "tournamentId",
      "entryType",
      "homeTeamId",
      "awayTeamId",
      "scheduledAt",
      "location",
      "venueId",
    ].some((key) => key in payload);

    const teamIds = [...new Set([nextHomeTeamId, nextAwayTeamId].filter((id): id is string => Boolean(id)))];
    const teamList = teamIds.length
      ? await db.select({ id: teams.id, name: teams.name }).from(teams).where(inArray(teams.id, teamIds)).execute()
      : [];
    const issues = schedulingChanged
      ? (
          await collectScheduleIssues(
            db,
            {
              matchId: id,
              tournamentId: nextTournamentId,
              entryType: payload.entryType !== undefined ? payload.entryType : existing.entryType,
              homeTeamId: nextHomeTeamId,
              awayTeamId: nextAwayTeamId,
              scheduledAt: nextScheduledAt,
              location: nextLocation,
              venueId: nextVenueId,
            },
            teamList,
          )
        ).issues
      : [];

    if (issues.length > 0 && !payload.allowScheduleOverride) {
      return c.json(
        {
          success: false,
          error: {
            message: `Schedule conflict: ${issues.map((issue) => issue.message).join(" ")}`,
            conflicts: issues,
          },
        },
        409,
      );
    }

    const { allowScheduleOverride: _allowScheduleOverride, ...updates } = payload;
    if (Object.keys(updates).length === 0) {
      return c.json({ success: true, data: existing });
    }

    const result = await db.transaction(async (tx) => {
      const t = tx as unknown as typeof db;
      const [updated] = await t
        .update(matches)
        .set(updates)
        .where(eq(matches.id, id))
        .returning({ ...getTableColumns(matches), txid: sql<string>`pg_current_xact_id()::text` });
      if (!updated) return null;
      const { txid, ...match } = updated;
      await logAudit(t, c.get("user").id, "update", "match", id, payload);
      return { ...match, txid };
    });

    if (!result) {
      return c.json({ success: false, error: { message: "Match not found" } }, 404);
    }

    return c.json({ success: true, data: result });
  },
);

matchRoutes.delete("/:id", requireAuth, requireRoles(...ADMIN_ROLES), async (c) => {
  const id = c.req.param("id");
  const db = createDb(c.env.DB);

  const deleted = await db.transaction(async (tx) => {
    const t = tx as unknown as typeof db;
    const [row] = await t.delete(matches).where(eq(matches.id, id)).returning({ id: matches.id });
    if (!row) return null;
    await logAudit(t, c.get("user").id, "delete", "match", id);
    return row;
  });

  if (!deleted) {
    return c.json({ success: false, error: { message: "Match not found" } }, 404);
  }

  return c.json({ success: true, data: deleted });
});
