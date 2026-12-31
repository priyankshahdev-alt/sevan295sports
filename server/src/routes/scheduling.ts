import { zValidator } from "@hono/zod-validator";
import { asc, eq, getTableColumns, inArray, ne } from "drizzle-orm";
import { Hono } from "hono";

import { createDb } from "../db/client.js";
import type { Db } from "../db/client.js";
import { groundBookings, matches, teamBlackoutDates, teams, tournamentFixtures, tournaments, venues } from "../db/schema.js";
import { logAudit } from "../lib/audit.js";
import {
  addDaysToKey,
  daysBetweenKeys,
  dateKeyWeekday,
  minutesToTime,
  scheduleDateKey,
  scheduleTimeMinutes,
  timeToMinutes,
  todayKey,
} from "../lib/blackout.js";
import {
  fixturesSaveSchema,
  groundBookingCreateSchema,
  groundBookingUpdateSchema,
  scheduleCommitSchema,
  scheduleGenerateSchema,
} from "../lib/schemas.js";
import { ADMIN_ROLES, requireAuth, requireRoles } from "../middleware/auth.js";
import type { AppEnv } from "../types.js";
import { collectScheduleIssues, type ScheduleIssue } from "./matches.js";

export const schedulingRoutes = new Hono<AppEnv>();

function normalizeGround(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function overlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function pairKey(a: string, b: string): string {
  return [a, b].sort().join("|");
}

async function bookingSelection(db: Db) {
  return db
    .select({
      ...getTableColumns(groundBookings),
      venueName: venues.name,
      tournamentName: tournaments.name,
    })
    .from(groundBookings)
    .leftJoin(venues, eq(groundBookings.venueId, venues.id))
    .leftJoin(tournaments, eq(groundBookings.tournamentId, tournaments.id))
    .orderBy(asc(groundBookings.date), asc(groundBookings.startTime), asc(groundBookings.groundName))
    .execute();
}

async function fixtureSelection(db: Db, tournamentId?: string) {
  const rows = await db
    .select({
      id: tournamentFixtures.id,
      tournamentId: tournamentFixtures.tournamentId,
      homeTeamId: tournamentFixtures.homeTeamId,
      awayTeamId: tournamentFixtures.awayTeamId,
      roundLabel: tournamentFixtures.roundLabel,
      sortOrder: tournamentFixtures.sortOrder,
    })
    .from(tournamentFixtures)
    .where(tournamentId ? eq(tournamentFixtures.tournamentId, tournamentId) : undefined)
    .orderBy(asc(tournamentFixtures.sortOrder), asc(tournamentFixtures.createdAt))
    .execute();

  const teamIds = [...new Set(rows.flatMap((row) => [row.homeTeamId, row.awayTeamId]))];
  const teamRows = teamIds.length
    ? await db.select({ id: teams.id, name: teams.name }).from(teams).where(inArray(teams.id, teamIds)).execute()
    : [];
  const nameMap = new Map(teamRows.map((team) => [team.id, team.name]));

  return rows.map((row) => ({
    ...row,
    homeTeamName: nameMap.get(row.homeTeamId) ?? "Team",
    awayTeamName: nameMap.get(row.awayTeamId) ?? "Team",
  }));
}

function validateBookingTimes(startTime: string, endTime: string): string | null {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (start === null || end === null) return "Choose valid start and end times";
  if (end <= start) return "End time must be after start time";
  return null;
}

async function findBookingOverlap(
  db: Db,
  input: { groundName: string; date: string; startTime: string; endTime: string },
  excludeId?: string,
): Promise<string | null> {
  const start = timeToMinutes(input.startTime);
  const end = timeToMinutes(input.endTime);
  if (start === null || end === null) return null;
  const sameDate = await db
    .select({
      id: groundBookings.id,
      groundName: groundBookings.groundName,
      startTime: groundBookings.startTime,
      endTime: groundBookings.endTime,
      type: groundBookings.type,
    })
    .from(groundBookings)
    .where(eq(groundBookings.date, input.date))
    .execute();
  const ground = normalizeGround(input.groundName);
  for (const row of sameDate) {
    if (excludeId && row.id === excludeId) continue;
    if (normalizeGround(row.groundName) !== ground) continue;
    const rowStart = timeToMinutes(row.startTime);
    const rowEnd = timeToMinutes(row.endTime);
    if (rowStart === null || rowEnd === null) continue;
    if (overlap(start, end, rowStart, rowEnd)) {
      return `${row.groundName} already has ${row.type === "available" ? "an available" : "a blocked"} booking on ${input.date} from ${row.startTime} to ${row.endTime}.`;
    }
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Ground bookings                                                            */
/* -------------------------------------------------------------------------- */

schedulingRoutes.get("/bookings", requireAuth, requireRoles(...ADMIN_ROLES), async (c) => {
  const db = createDb(c.env.DB);
  return c.json({ success: true, data: await bookingSelection(db) });
});

schedulingRoutes.post(
  "/bookings",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", groundBookingCreateSchema),
  async (c) => {
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);
    const user = c.get("user");

    const timeError = validateBookingTimes(payload.startTime, payload.endTime);
    if (timeError) return c.json({ success: false, error: { message: timeError } }, 400);

    if (payload.tournamentId) {
      const tournament = await db
        .select({ id: tournaments.id })
        .from(tournaments)
        .where(eq(tournaments.id, payload.tournamentId))
        .limit(1)
        .then((rows) => rows[0]);
      if (!tournament) return c.json({ success: false, error: { message: "Tournament not found" } }, 404);
    }
    if (payload.venueId) {
      const venue = await db
        .select({ id: venues.id })
        .from(venues)
        .where(eq(venues.id, payload.venueId))
        .limit(1)
        .then((rows) => rows[0]);
      if (!venue) return c.json({ success: false, error: { message: "Venue not found" } }, 404);
    }

    const groundName = payload.groundName.trim();
    const overlapMessage = await findBookingOverlap(db, {
      groundName,
      date: payload.date,
      startTime: payload.startTime,
      endTime: payload.endTime,
    });
    if (overlapMessage) return c.json({ success: false, error: { message: overlapMessage } }, 409);

    const id = crypto.randomUUID();
    const created = await db.transaction(async (tx) => {
      const t = tx as unknown as typeof db;
      const [row] = await t
        .insert(groundBookings)
        .values({
          id,
          groundName,
          venueId: payload.venueId || null,
          tournamentId: payload.tournamentId || null,
          date: payload.date,
          startTime: payload.startTime,
          endTime: payload.endTime,
          maxMatches: payload.maxMatches && payload.maxMatches > 0 ? payload.maxMatches : null,
          type: payload.type,
          notes: payload.notes?.trim() || null,
          createdBy: user.id,
        })
        .returning();
      await logAudit(t, user.id, "create", "ground_booking", id, {
        groundName,
        date: payload.date,
        startTime: payload.startTime,
        endTime: payload.endTime,
        type: payload.type,
      });
      return row;
    });

    const all = await bookingSelection(db);
    return c.json({ success: true, data: all.find((row) => row.id === created.id) ?? created }, 201);
  },
);

schedulingRoutes.patch(
  "/bookings/:id",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", groundBookingUpdateSchema),
  async (c) => {
    const id = c.req.param("id");
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);
    const user = c.get("user");

    const existing = await db.select().from(groundBookings).where(eq(groundBookings.id, id)).limit(1).then((rows) => rows[0]);
    if (!existing) return c.json({ success: false, error: { message: "Ground booking not found" } }, 404);

    const next = {
      groundName: payload.groundName !== undefined ? payload.groundName.trim() : existing.groundName,
      venueId: payload.venueId !== undefined ? payload.venueId || null : existing.venueId,
      tournamentId: payload.tournamentId !== undefined ? payload.tournamentId || null : existing.tournamentId,
      date: payload.date ?? existing.date,
      startTime: payload.startTime ?? existing.startTime,
      endTime: payload.endTime ?? existing.endTime,
      maxMatches:
        payload.maxMatches !== undefined
          ? payload.maxMatches && payload.maxMatches > 0
            ? payload.maxMatches
            : null
          : existing.maxMatches,
      type: payload.type ?? existing.type,
      notes: payload.notes !== undefined ? payload.notes?.trim() || null : existing.notes,
    };

    const timeError = validateBookingTimes(next.startTime, next.endTime);
    if (timeError) return c.json({ success: false, error: { message: timeError } }, 400);

    if (payload.tournamentId) {
      const tournament = await db
        .select({ id: tournaments.id })
        .from(tournaments)
        .where(eq(tournaments.id, payload.tournamentId))
        .limit(1)
        .then((rows) => rows[0]);
      if (!tournament) return c.json({ success: false, error: { message: "Tournament not found" } }, 404);
    }

    const overlapMessage = await findBookingOverlap(db, next, id);
    if (overlapMessage) return c.json({ success: false, error: { message: overlapMessage } }, 409);

    const updated = await db.transaction(async (tx) => {
      const t = tx as unknown as typeof db;
      const [row] = await t.update(groundBookings).set(next).where(eq(groundBookings.id, id)).returning();
      await logAudit(t, user.id, "update", "ground_booking", id, next);
      return row;
    });

    const all = await bookingSelection(db);
    return c.json({ success: true, data: all.find((row) => row.id === updated.id) ?? updated });
  },
);

schedulingRoutes.delete("/bookings/:id", requireAuth, requireRoles(...ADMIN_ROLES), async (c) => {
  const id = c.req.param("id");
  const db = createDb(c.env.DB);
  const deleted = await db.transaction(async (tx) => {
    const t = tx as unknown as typeof db;
    const [row] = await t.delete(groundBookings).where(eq(groundBookings.id, id)).returning({ id: groundBookings.id });
    if (!row) return null;
    await logAudit(t, c.get("user").id, "delete", "ground_booking", id);
    return row;
  });
  if (!deleted) return c.json({ success: false, error: { message: "Ground booking not found" } }, 404);
  return c.json({ success: true, data: deleted });
});

/* -------------------------------------------------------------------------- */
/* Tournament fixtures                                                        */
/* -------------------------------------------------------------------------- */

schedulingRoutes.get("/fixtures", requireAuth, requireRoles(...ADMIN_ROLES), async (c) => {
  const tournamentId = c.req.query("tournamentId");
  const db = createDb(c.env.DB);
  return c.json({ success: true, data: await fixtureSelection(db, tournamentId || undefined) });
});

schedulingRoutes.put(
  "/fixtures",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", fixturesSaveSchema),
  async (c) => {
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);
    const user = c.get("user");

    const tournament = await db
      .select({ id: tournaments.id, name: tournaments.name, allowRepeatedOpponents: tournaments.allowRepeatedOpponents })
      .from(tournaments)
      .where(eq(tournaments.id, payload.tournamentId))
      .limit(1)
      .then((rows) => rows[0]);
    if (!tournament) return c.json({ success: false, error: { message: "Tournament not found" } }, 404);

    const allTeams = await db.select({ id: teams.id, name: teams.name }).from(teams).execute();
    const teamMap = new Map(allTeams.map((team) => [team.id, team.name]));
    const seenPairs = new Set<string>();

    for (const fixture of payload.fixtures) {
      if (!teamMap.has(fixture.homeTeamId) || !teamMap.has(fixture.awayTeamId)) {
        return c.json({ success: false, error: { message: "One of the selected teams no longer exists" } }, 400);
      }
      if (fixture.homeTeamId === fixture.awayTeamId) {
        return c.json({ success: false, error: { message: "Team A and Team B must be different" } }, 400);
      }
      const key = pairKey(fixture.homeTeamId, fixture.awayTeamId);
      if (seenPairs.has(key) && !tournament.allowRepeatedOpponents) {
        return c.json(
          {
            success: false,
            error: {
              message: `${teamMap.get(fixture.homeTeamId)} and ${teamMap.get(fixture.awayTeamId)} appear more than once. Enable "Allow repeated opponents" for this tournament to allow repeat fixtures.`,
            },
          },
          400,
        );
      }
      seenPairs.add(key);
    }

    await db.transaction(async (tx) => {
      const t = tx as unknown as typeof db;
      await t.delete(tournamentFixtures).where(eq(tournamentFixtures.tournamentId, payload.tournamentId));
      if (payload.fixtures.length > 0) {
        await t.insert(tournamentFixtures).values(
          payload.fixtures.map((fixture, index) => ({
            id: crypto.randomUUID(),
            tournamentId: payload.tournamentId,
            homeTeamId: fixture.homeTeamId,
            awayTeamId: fixture.awayTeamId,
            roundLabel: fixture.roundLabel?.trim() || null,
            sortOrder: index,
          })),
        );
      }
      await logAudit(t, user.id, "replace", "tournament_fixture", payload.tournamentId, {
        count: payload.fixtures.length,
      });
    });

    return c.json({ success: true, data: await fixtureSelection(db, payload.tournamentId) });
  },
);

/* -------------------------------------------------------------------------- */
/* Schedule generation                                                        */
/* -------------------------------------------------------------------------- */

type FixtureInput = {
  homeTeamId: string;
  awayTeamId: string;
  homeTeamName?: string;
  awayTeamName?: string;
  roundLabel?: string | null;
  roundOrder?: number;
  stage?: "league" | "final";
};

function isPlaceholderTeamId(id: string | null | undefined): boolean {
  return Boolean(id && id.startsWith("__tbd_"));
}

function fixtureTeamName(fixture: FixtureInput, side: "home" | "away", teamMap: Map<string, string>): string {
  const id = side === "home" ? fixture.homeTeamId : fixture.awayTeamId;
  const fallback = side === "home" ? fixture.homeTeamName : fixture.awayTeamName;
  return teamMap.get(id) ?? fallback?.trim() ?? (isPlaceholderTeamId(id) ? "TBD" : "Team");
}

type Slot = {
  id: string;
  bookingId: string;
  groundName: string;
  venueId: string | null;
  date: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
};

type ExistingMatch = {
  id: string;
  tournamentId: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  scheduledAt: string | null;
  location: string | null;
  venueName: string | null;
  status: string;
  entryType: string;
};

class CommitConflictError extends Error {
  issues: ScheduleIssue[];
  constructor(issues: ScheduleIssue[]) {
    super(issues.map((issue) => issue.message).join(" "));
    this.issues = issues;
  }
}

schedulingRoutes.post(
  "/generate",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", scheduleGenerateSchema),
  async (c) => {
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);

    const tournament = await db
      .select()
      .from(tournaments)
      .where(eq(tournaments.id, payload.tournamentId))
      .limit(1)
      .then((rows) => rows[0]);
    if (!tournament) return c.json({ success: false, error: { message: "Tournament not found" } }, 404);

    const allTeams = await db.select({ id: teams.id, name: teams.name }).from(teams).execute();
    const teamMap = new Map(allTeams.map((team) => [team.id, team.name]));

    let fixtures: FixtureInput[] = payload.fixtures ?? [];
    if (fixtures.length === 0) {
      const saved = await db
        .select({
          homeTeamId: tournamentFixtures.homeTeamId,
          awayTeamId: tournamentFixtures.awayTeamId,
          roundLabel: tournamentFixtures.roundLabel,
        })
        .from(tournamentFixtures)
        .where(eq(tournamentFixtures.tournamentId, tournament.id))
        .orderBy(asc(tournamentFixtures.sortOrder))
        .execute();
      fixtures = saved.map((row) => ({ ...row, stage: "league" as const, roundOrder: 0 }));
    }
    if (fixtures.length === 0) {
      return c.json({ success: false, error: { message: "Add at least one fixture before generating a schedule." } }, 400);
    }

    const allowRepeatedOpponents = tournament.allowRepeatedOpponents;
    const seenPairs = new Set<string>();
    for (const fixture of fixtures) {
      const homePlaceholder = isPlaceholderTeamId(fixture.homeTeamId);
      const awayPlaceholder = isPlaceholderTeamId(fixture.awayTeamId);
      if (!homePlaceholder && !teamMap.has(fixture.homeTeamId)) {
        return c.json({ success: false, error: { message: "One of the fixture teams no longer exists." } }, 400);
      }
      if (!awayPlaceholder && !teamMap.has(fixture.awayTeamId)) {
        return c.json({ success: false, error: { message: "One of the fixture teams no longer exists." } }, 400);
      }
      if (!homePlaceholder && fixture.homeTeamId === fixture.awayTeamId) {
        return c.json({ success: false, error: { message: "A fixture cannot have the same team on both sides." } }, 400);
      }
      const key = pairKey(fixture.homeTeamId, fixture.awayTeamId);
      if (seenPairs.has(key) && !allowRepeatedOpponents) {
        return c.json(
          {
            success: false,
            error: {
              message: `${fixtureTeamName(fixture, "home", teamMap)} and ${fixtureTeamName(fixture, "away", teamMap)} appear more than once. Enable "Allow repeated opponents" in Fixtures & Rules first.`,
            },
          },
          400,
        );
      }
      seenPairs.add(key);
    }

    const matchDuration = Math.max(15, tournament.matchDurationMinutes || 90);
    const gap = Math.max(0, tournament.slotGapMinutes ?? 30);
    const minRestDays = Math.max(0, tournament.minRestDays ?? 0);
    const maxMatchesPerTeam = Math.max(0, tournament.maxMatchesPerTeam ?? 0);

    const tournamentStart = scheduleDateKey(tournament.startDate);
    const tournamentEnd = scheduleDateKey(tournament.endDate);

    const allBookings = await bookingSelection(db);
    const bookingIdSet = payload.bookingIds !== undefined ? new Set(payload.bookingIds) : null;
    const selectedAvailableBookings = allBookings.filter((booking) => {
      if (booking.type !== "available") return false;
      if (booking.tournamentId && booking.tournamentId !== tournament.id) return false;
      if (bookingIdSet && !bookingIdSet.has(booking.id)) return false;
      if (tournamentStart && booking.date < tournamentStart) return false;
      if (tournamentEnd && booking.date > tournamentEnd) return false;
      if (payload.allowedWeekdays && payload.allowedWeekdays.length > 0) {
        const weekday = dateKeyWeekday(booking.date);
        if (weekday === null || !payload.allowedWeekdays.includes(weekday)) return false;
      }
      return true;
    });
    const groundless = selectedAvailableBookings.length === 0;

    const blockedWindows = new Map<string, { start: number; end: number }[]>();
    for (const booking of allBookings) {
      if (booking.type !== "blocked") continue;
      const start = timeToMinutes(booking.startTime);
      const end = timeToMinutes(booking.endTime);
      if (start === null || end === null) continue;
      const key = `${normalizeGround(booking.groundName)}|${booking.date}`;
      const list = blockedWindows.get(key) ?? [];
      list.push({ start, end });
      blockedWindows.set(key, list);
    }

    const existingMatches: ExistingMatch[] = await db
      .select({
        id: matches.id,
        tournamentId: matches.tournamentId,
        homeTeamId: matches.homeTeamId,
        awayTeamId: matches.awayTeamId,
        scheduledAt: matches.scheduledAt,
        location: matches.location,
        venueName: venues.name,
        status: matches.status,
        entryType: matches.entryType,
      })
      .from(matches)
      .leftJoin(venues, eq(matches.venueId, venues.id))
      .where(ne(matches.status, "cancelled"))
      .execute();

    const existingGroundOccupancy = new Map<
      string,
      { start: number; end: number; timeMissing: boolean }[]
    >();
    for (const match of existingMatches) {
      const dateKey = scheduleDateKey(match.scheduledAt);
      if (!dateKey) continue;
      const ground = normalizeGround((match.location ?? "").trim() || (match.venueName ?? "").trim());
      if (!ground) continue;
      const key = `${ground}|${dateKey}`;
      const list = existingGroundOccupancy.get(key) ?? [];
      const start = scheduleTimeMinutes(match.scheduledAt);
      if (start === null) {
        list.push({ start: 0, end: 24 * 60, timeMissing: true });
      } else {
        list.push({ start, end: start + matchDuration, timeMissing: false });
      }
      existingGroundOccupancy.set(key, list);
    }

    const slots: Slot[] = [];
    if (selectedAvailableBookings.length > 0) {
      for (const booking of selectedAvailableBookings) {
        const start = timeToMinutes(booking.startTime);
        const end = timeToMinutes(booking.endTime);
        if (start === null || end === null) continue;
        const key = `${normalizeGround(booking.groundName)}|${booking.date}`;
        const blocked = blockedWindows.get(key) ?? [];
        const occupied = existingGroundOccupancy.get(key) ?? [];
        const limit = booking.maxMatches && booking.maxMatches > 0 ? booking.maxMatches : Number.POSITIVE_INFINITY;
        let createdForBooking = 0;
        for (let cursor = start; cursor + matchDuration <= end; cursor += matchDuration + gap) {
          if (createdForBooking >= limit) break;
          const slotStart = cursor;
          const slotEnd = cursor + matchDuration;
          if (blocked.some((window) => overlap(slotStart, slotEnd, window.start, window.end))) continue;
          if (
            occupied.some((window) => {
              if (window.timeMissing) return true;
              return slotStart < window.end + gap && slotEnd + gap > window.start;
            })
          ) {
            continue;
          }
          slots.push({
            id: `${booking.id}:${minutesToTime(slotStart)}`,
            bookingId: booking.id,
            groundName: booking.groundName,
            venueId: booking.venueId,
            date: booking.date,
            startTime: minutesToTime(slotStart),
            endTime: minutesToTime(slotEnd),
            startMinutes: slotStart,
            endMinutes: slotEnd,
          });
          createdForBooking += 1;
        }
      }
    } else {
      // No ground bookings yet: suggest dates and times across the tournament
      // window. Grounds are left as TBD so they can be assigned later.
      const virtualGround = tournament.groundName?.trim() || "Ground TBD";
      const startKey = tournamentStart ?? todayKey();
      let endKey = tournamentEnd ?? addDaysToKey(startKey, 30);
      if (endKey < startKey) endKey = addDaysToKey(startKey, 30);
      const dayStart = 9 * 60;
      const dayEnd = 21 * 60;
      let date = startKey;
      let guard = 0;
      while (date <= endKey && guard < 366) {
        const weekday = dateKeyWeekday(date);
        const weekdayAllowed =
          !payload.allowedWeekdays ||
          payload.allowedWeekdays.length === 0 ||
          (weekday !== null && payload.allowedWeekdays.includes(weekday));
        if (weekdayAllowed) {
          let cursor = dayStart;
          let index = 0;
          while (cursor + matchDuration <= dayEnd) {
            slots.push({
              id: `auto:${date}:${index}`,
              bookingId: `auto:${date}`,
              groundName: virtualGround,
              venueId: null,
              date,
              startTime: minutesToTime(cursor),
              endTime: minutesToTime(cursor + matchDuration),
              startMinutes: cursor,
              endMinutes: cursor + matchDuration,
            });
            cursor += matchDuration + gap;
            index += 1;
          }
        }
        date = addDaysToKey(date, 1);
        guard += 1;
      }
    }
    slots.sort((a, b) => a.date.localeCompare(b.date) || a.startMinutes - b.startMinutes || a.groundName.localeCompare(b.groundName));

    const blackoutRows = await db
      .select({
        teamId: teamBlackoutDates.teamId,
        tournamentId: teamBlackoutDates.tournamentId,
        date: teamBlackoutDates.date,
        reason: teamBlackoutDates.reason,
      })
      .from(teamBlackoutDates)
      .execute();
    const blackoutKeys = new Set<string>();
    const blackoutCountByTeam = new Map<string, number>();
    for (const row of blackoutRows) {
      if (row.tournamentId && row.tournamentId !== tournament.id) continue;
      blackoutKeys.add(`${row.teamId}|${row.date}`);
      blackoutCountByTeam.set(row.teamId, (blackoutCountByTeam.get(row.teamId) ?? 0) + 1);
    }

    const baseTeamDates = new Map<string, Set<string>>();
    for (const match of existingMatches) {
      const dateKey = scheduleDateKey(match.scheduledAt);
      if (!dateKey) continue;
      for (const teamId of [match.homeTeamId, match.awayTeamId]) {
        if (!teamId) continue;
        const set = baseTeamDates.get(teamId) ?? new Set<string>();
        set.add(dateKey);
        baseTeamDates.set(teamId, set);
      }
    }

    const baseTournamentCounts = new Map<string, number>();
    const basePairCounts = new Map<string, number>();
    for (const match of existingMatches) {
      if (match.tournamentId !== tournament.id || match.entryType !== "match") continue;
      for (const teamId of [match.homeTeamId, match.awayTeamId]) {
        if (!teamId) continue;
        baseTournamentCounts.set(teamId, (baseTournamentCounts.get(teamId) ?? 0) + 1);
      }
      if (match.homeTeamId && match.awayTeamId) {
        const key = pairKey(match.homeTeamId, match.awayTeamId);
        basePairCounts.set(key, (basePairCounts.get(key) ?? 0) + 1);
      }
    }

    const cloneTeamDates = () => {
      const map = new Map<string, Set<string>>();
      for (const [teamId, dates] of baseTeamDates) map.set(teamId, new Set(dates));
      return map;
    };

    const teamDates = cloneTeamDates();
    const tournamentCounts = new Map(baseTournamentCounts);
    const pairCounts = new Map(basePairCounts);
    const usedSlots = new Set<string>();

    const realTeamIdsOf = (fixture: FixtureInput) =>
      [fixture.homeTeamId, fixture.awayTeamId].filter((teamId) => !isPlaceholderTeamId(teamId));

    const checkPlacement = (fixture: FixtureInput, slot: Slot): string | null => {
      if (usedSlots.has(slot.id)) return "slot_used";
      for (const teamId of realTeamIdsOf(fixture)) {
        if (blackoutKeys.has(`${teamId}|${slot.date}`)) return "blackout";
        const dates = teamDates.get(teamId);
        if (dates?.has(slot.date)) return "same_day";
        if (minRestDays > 0 && dates) {
          for (const otherDate of dates) {
            const diff = daysBetweenKeys(slot.date, otherDate);
            if (diff !== null && diff > 0 && diff <= minRestDays) return "rest";
          }
        }
        if (maxMatchesPerTeam > 0 && (tournamentCounts.get(teamId) ?? 0) >= maxMatchesPerTeam) return "max_matches";
      }
      if (!allowRepeatedOpponents && (pairCounts.get(pairKey(fixture.homeTeamId, fixture.awayTeamId)) ?? 0) > 0) {
        return "repeat";
      }
      return null;
    };

    const applyPlacement = (fixture: FixtureInput, slot: Slot) => {
      usedSlots.add(slot.id);
      for (const teamId of realTeamIdsOf(fixture)) {
        const set = teamDates.get(teamId) ?? new Set<string>();
        set.add(slot.date);
        teamDates.set(teamId, set);
        tournamentCounts.set(teamId, (tournamentCounts.get(teamId) ?? 0) + 1);
      }
      const key = pairKey(fixture.homeTeamId, fixture.awayTeamId);
      pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
    };

    const undoPlacement = (fixture: FixtureInput, slot: Slot) => {
      usedSlots.delete(slot.id);
      for (const teamId of realTeamIdsOf(fixture)) {
        teamDates.get(teamId)?.delete(slot.date);
        tournamentCounts.set(teamId, Math.max(0, (tournamentCounts.get(teamId) ?? 1) - 1));
      }
      const key = pairKey(fixture.homeTeamId, fixture.awayTeamId);
      pairCounts.set(key, Math.max(0, (pairCounts.get(key) ?? 1) - 1));
    };

    const hardness = (fixture: FixtureInput) =>
      (blackoutCountByTeam.get(fixture.homeTeamId) ?? 0) +
      (blackoutCountByTeam.get(fixture.awayTeamId) ?? 0) +
      (baseTournamentCounts.get(fixture.homeTeamId) ?? 0) +
      (baseTournamentCounts.get(fixture.awayTeamId) ?? 0);

    type Placement = { fixture: FixtureInput; slot: Slot };

    const groupedFixtures = new Map<number, FixtureInput[]>();
    for (const fixture of fixtures) {
      const key = groundless
        ? fixture.roundOrder ?? 0
        : fixture.stage === "final"
          ? 1000 + (fixture.roundOrder ?? 1)
          : 0;
      const list = groupedFixtures.get(key) ?? [];
      list.push(fixture);
      groupedFixtures.set(key, list);
    }
    const fixtureGroups = [...groupedFixtures.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([order, list]) => ({ order, fixtures: list }));

    const virtualDates = groundless ? [...new Set(slots.map((slot) => slot.date))].sort() : [];
    const virtualDateIndex = new Map(virtualDates.map((date, index) => [date, index]));

    const scheduledPlacements: Placement[] = [];
    let lastGroupMaxSlot: Slot | null = null;
    let lastGroupMaxDateIndex = -1;

    fixtureGroups.forEach((group, groupIndex) => {
      let minDateIndex = 0;
      if (groundless && virtualDates.length > 0) {
        const dateCount = virtualDates.length;
        const groupCount = fixtureGroups.length;
        const spreadIndex =
          groupCount <= 1 || dateCount <= 1
            ? 0
            : Math.floor((groupIndex * (dateCount - 1)) / (groupCount - 1));
        minDateIndex = groupIndex === 0 ? spreadIndex : Math.max(spreadIndex, lastGroupMaxDateIndex + 1);
      }

      const candidateSlots = slots.filter((slot) => {
        if (usedSlots.has(slot.id)) return false;
        if (groundless) {
          const index = virtualDateIndex.get(slot.date);
          return index !== undefined && index >= minDateIndex;
        }
        if (groupIndex > 0 && lastGroupMaxSlot) {
          if (slot.date < lastGroupMaxSlot.date) return false;
          if (slot.date === lastGroupMaxSlot.date && slot.startMinutes < lastGroupMaxSlot.endMinutes) return false;
        }
        return true;
      });
      if (candidateSlots.length === 0) return;

      const orderedFixtures = group.fixtures
        .map((fixture, index) => ({ fixture, index }))
        .sort((a, b) => hardness(b.fixture) - hardness(a.fixture) || a.index - b.index)
        .map((item) => item.fixture);

      const current: Placement[] = [];
      let best: Placement[] = [];
      let nodes = 0;
      const maxNodes = 30_000;

      const dfs = (): boolean => {
        nodes += 1;
        if (current.length > best.length) best = current.slice();
        if (current.length === orderedFixtures.length) return true;
        if (nodes > maxNodes) return false;
        const fixture = orderedFixtures[current.length];
        for (const slot of candidateSlots) {
          if (nodes > maxNodes) break;
          if (checkPlacement(fixture, slot) !== null) continue;
          applyPlacement(fixture, slot);
          current.push({ fixture, slot });
          const done = dfs();
          current.pop();
          undoPlacement(fixture, slot);
          if (done) return true;
        }
        return false;
      };

      dfs();

      if (best.length > 0) {
        for (const placement of best) {
          applyPlacement(placement.fixture, placement.slot);
          scheduledPlacements.push(placement);
        }
        for (const placement of best) {
          const slot = placement.slot;
          if (groundless) {
            const index = virtualDateIndex.get(slot.date) ?? -1;
            if (index > lastGroupMaxDateIndex) lastGroupMaxDateIndex = index;
          } else if (
            !lastGroupMaxSlot ||
            slot.date > lastGroupMaxSlot.date ||
            (slot.date === lastGroupMaxSlot.date && slot.endMinutes > lastGroupMaxSlot.endMinutes)
          ) {
            lastGroupMaxSlot = slot;
          }
        }
      }
    });

    const scheduledSorted = scheduledPlacements
      .slice()
      .sort(
        (a, b) =>
          a.slot.date.localeCompare(b.slot.date) ||
          a.slot.startMinutes - b.slot.startMinutes ||
          a.slot.groundName.localeCompare(b.slot.groundName),
      );

    const scheduledSet = new Set(scheduledSorted.map((item) => item.fixture));
    const scheduled = scheduledSorted.map((item, index) => ({
      homeTeamId: item.fixture.homeTeamId,
      awayTeamId: item.fixture.awayTeamId,
      homeTeamName: fixtureTeamName(item.fixture, "home", teamMap),
      awayTeamName: fixtureTeamName(item.fixture, "away", teamMap),
      roundLabel: item.fixture.roundLabel ?? null,
      scheduledAt: `${item.slot.date}T${item.slot.startTime}`,
      date: item.slot.date,
      time: item.slot.startTime,
      endTime: item.slot.endTime,
      location: item.slot.groundName,
      venueId: item.slot.venueId,
      matchNumber: `M${index + 1}`,
      format: tournament.format,
    }));

    // Diagnose why any remaining fixtures could not be placed.
    const finalTeamDates = cloneTeamDates();
    const finalCounts = new Map(baseTournamentCounts);
    const finalPairs = new Map(basePairCounts);
    const finalUsedSlots = new Set<string>();
    for (const item of scheduledSorted) {
      finalUsedSlots.add(item.slot.id);
      for (const teamId of realTeamIdsOf(item.fixture)) {
        const set = finalTeamDates.get(teamId) ?? new Set<string>();
        set.add(item.slot.date);
        finalTeamDates.set(teamId, set);
        finalCounts.set(teamId, (finalCounts.get(teamId) ?? 0) + 1);
      }
      const key = pairKey(item.fixture.homeTeamId, item.fixture.awayTeamId);
      finalPairs.set(key, (finalPairs.get(key) ?? 0) + 1);
    }

    const diagnose = (fixture: FixtureInput): string => {
      if (slots.length === 0) {
        return groundless
          ? "No tournament dates are available. Set the tournament start and end dates first."
          : "No available ground booking slots. Add or extend a ground booking for the tournament dates.";
      }
      if (!allowRepeatedOpponents && (finalPairs.get(pairKey(fixture.homeTeamId, fixture.awayTeamId)) ?? 0) > 0) {
        return "These teams have already played each other and this tournament does not allow repeated opponents.";
      }
      if (maxMatchesPerTeam > 0) {
        for (const teamId of realTeamIdsOf(fixture)) {
          if ((finalCounts.get(teamId) ?? 0) >= maxMatchesPerTeam) {
            return `${teamMap.get(teamId) ?? "Team"} has reached the tournament limit of ${maxMatchesPerTeam} match${
              maxMatchesPerTeam === 1 ? "" : "es"
            }.`;
          }
        }
      }
      const freeSlots = slots.filter((slot) => !finalUsedSlots.has(slot.id));
      if (freeSlots.length === 0) {
        return groundless
          ? "All available dates and times in the tournament window are already used. Extend the tournament end date or reduce matches."
          : `All ${slots.length} available ground slot${slots.length === 1 ? " is" : "s are"} already used.`;
      }
      const reasons = new Set<string>();
      for (const slot of freeSlots) {
        for (const teamId of realTeamIdsOf(fixture)) {
          if (blackoutKeys.has(`${teamId}|${slot.date}`)) {
            reasons.add("blackout");
            continue;
          }
          const dates = finalTeamDates.get(teamId);
          if (dates?.has(slot.date)) {
            reasons.add("same_day");
            continue;
          }
          if (minRestDays > 0 && dates) {
            for (const otherDate of dates) {
              const diff = daysBetweenKeys(slot.date, otherDate);
              if (diff !== null && diff > 0 && diff <= minRestDays) reasons.add("rest");
            }
          }
        }
      }
      if (reasons.has("blackout") && reasons.has("same_day")) {
        return "No common free day in the available dates — a team has a blackout date or is already playing on those dates.";
      }
      if (reasons.has("blackout")) {
        return "No free day in the available dates — a team has a blackout date on those dates.";
      }
      if (reasons.has("same_day")) {
        return "No common free day in the available dates — a team is already playing on those dates.";
      }
      if (reasons.has("rest")) {
        return `No free day respects the minimum rest gap of ${minRestDays} day${minRestDays === 1 ? "" : "s"}.`;
      }
      return groundless
        ? "Could not fit this match into the remaining tournament dates. Add more days to the tournament or reduce matches per team."
        : "Could not fit this fixture into the remaining ground slots.";
    };

    const unplaced = fixtures
      .filter((fixture) => !scheduledSet.has(fixture))
      .map((fixture) => ({
        homeTeamId: fixture.homeTeamId,
        awayTeamId: fixture.awayTeamId,
        homeTeamName: fixtureTeamName(fixture, "home", teamMap),
        awayTeamName: fixtureTeamName(fixture, "away", teamMap),
        roundLabel: fixture.roundLabel ?? null,
        reason: diagnose(fixture),
      }));

    return c.json({
      success: true,
      data: {
        scheduled,
        unplaced,
        stats: {
          fixtures: fixtures.length,
          scheduled: scheduled.length,
          slots: slots.length,
          bookings: selectedAvailableBookings.length,
          matchDurationMinutes: matchDuration,
          slotGapMinutes: gap,
          groundless,
        },
        rules: {
          matchDurationMinutes: matchDuration,
          slotGapMinutes: gap,
          minRestDays,
          maxMatchesPerTeam,
          allowRepeatedOpponents,
        },
      },
    });
  },
);

schedulingRoutes.post(
  "/commit",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", scheduleCommitSchema),
  async (c) => {
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);
    const user = c.get("user");

    const tournament = await db
      .select()
      .from(tournaments)
      .where(eq(tournaments.id, payload.tournamentId))
      .limit(1)
      .then((rows) => rows[0]);
    if (!tournament) return c.json({ success: false, error: { message: "Tournament not found" } }, 404);

    const isTbdId = (id: string | null | undefined) => !id || isPlaceholderTeamId(id);
    const teamIds = [
      ...new Set(
        payload.matches
          .flatMap((row) => [row.homeTeamId, row.awayTeamId])
          .filter((id): id is string => Boolean(id) && !isTbdId(id)),
      ),
    ];
    const teamRows = teamIds.length
      ? await db.select({ id: teams.id, name: teams.name }).from(teams).where(inArray(teams.id, teamIds)).execute()
      : [];
    const teamMap = new Map(teamRows.map((team) => [team.id, team.name]));

    for (const row of payload.matches) {
      const homeId = isTbdId(row.homeTeamId) ? null : row.homeTeamId ?? null;
      const awayId = isTbdId(row.awayTeamId) ? null : row.awayTeamId ?? null;
      if ((homeId && !teamMap.has(homeId)) || (awayId && !teamMap.has(awayId))) {
        return c.json({ success: false, error: { message: "One of the selected teams no longer exists." } }, 400);
      }
      if (homeId && awayId && homeId === awayId) {
        return c.json({ success: false, error: { message: "A match cannot have the same team on both sides." } }, 400);
      }
    }

    const runId = crypto.randomUUID();
    const createdIds: string[] = [];

    try {
      await db.transaction(async (tx) => {
        const t = tx as unknown as typeof db;
        for (const row of payload.matches) {
          const homeId = isTbdId(row.homeTeamId) ? null : row.homeTeamId ?? null;
          const awayId = isTbdId(row.awayTeamId) ? null : row.awayTeamId ?? null;
          const { issues } = await collectScheduleIssues(
            t,
            {
              tournamentId: tournament.id,
              entryType: "match",
              homeTeamId: homeId,
              awayTeamId: awayId,
              scheduledAt: row.scheduledAt,
              location: row.location,
              venueId: row.venueId ?? null,
            },
            teamRows,
          );
          if (issues.length > 0) throw new CommitConflictError(issues);

          const id = crypto.randomUUID();
          const homeName = homeId ? teamMap.get(homeId) ?? "Team" : "TBD";
          const awayName = awayId ? teamMap.get(awayId) ?? "Team" : "TBD";
          const fallbackTitle =
            homeId && awayId
              ? `${homeName} vs ${awayName}`
              : row.roundLabel?.trim() || `${homeName} vs ${awayName}`;
          await t.insert(matches).values({
            id,
            tournamentId: tournament.id,
            homeTeamId: homeId,
            awayTeamId: awayId,
            venueId: row.venueId ?? null,
            matchNumber: row.matchNumber?.trim() || null,
            title: row.title?.trim() || fallbackTitle,
            entryType: "match",
            location: row.location.trim(),
            format: row.format || tournament.format,
            status: "upcoming",
            scheduledAt: row.scheduledAt,
            scheduleRunId: runId,
          });
          createdIds.push(id);
        }
        await logAudit(t, user.id, "create", "schedule_run", runId, {
          tournamentId: tournament.id,
          tournamentName: tournament.name,
          matches: createdIds.length,
        });
      });
    } catch (error) {
      if (error instanceof CommitConflictError) {
        return c.json(
          {
            success: false,
            error: {
              message: `Schedule conflict: ${error.issues.map((issue) => issue.message).join(" ")}`,
              conflicts: error.issues,
            },
          },
          409,
        );
      }
      throw error;
    }

    return c.json({ success: true, data: { runId, created: createdIds.length, matchIds: createdIds } }, 201);
  },
);

schedulingRoutes.delete("/runs/:runId", requireAuth, requireRoles(...ADMIN_ROLES), async (c) => {
  const runId = c.req.param("runId");
  const db = createDb(c.env.DB);
  const deleted = await db.transaction(async (tx) => {
    const t = tx as unknown as typeof db;
    const rows = await t
      .delete(matches)
      .where(eq(matches.scheduleRunId, runId))
      .returning({ id: matches.id });
    if (rows.length > 0) {
      await logAudit(t, c.get("user").id, "delete", "schedule_run", runId, { deleted: rows.length });
    }
    return rows.length;
  });
  if (deleted === 0) {
    return c.json({ success: false, error: { message: "No generated matches found for this schedule run." } }, 404);
  }
  return c.json({ success: true, data: { deleted } });
});
