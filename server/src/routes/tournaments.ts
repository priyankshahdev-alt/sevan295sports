import { zValidator } from "@hono/zod-validator";
import { and, desc, eq, getTableColumns, or } from "drizzle-orm";
import { Hono } from "hono";

import { createDb } from "../db/client.js";
import { leagues, playerProfiles, players, teamPlayers, teams, tournamentRegistrations, tournaments, tournamentTeams, users, venues } from "../db/schema.js";
import { logAudit } from "../lib/audit.js";
import { tournamentCreateSchema, tournamentJoinSchema, tournamentRegisterSchema, tournamentRegistrationStatusSchema, tournamentUpdateSchema } from "../lib/schemas.js";
import { missingProfileFields } from "../lib/profile-status.js";
import { nowIso, uniqueSlug } from "../lib/slug.js";
import { ADMIN_ROLES, requireAuth, requireRoles } from "../middleware/auth.js";
import type { AppEnv } from "../types.js";

export const tournamentRoutes = new Hono<AppEnv>();

function validateTournamentDates(startDate?: string | null, endDate?: string | null): string | null {
  const startValue = (startDate ?? "").trim();
  const endValue = (endDate ?? "").trim();
  if (!startValue || !endValue) return null;
  const start = new Date(startValue).getTime();
  const end = new Date(endValue).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "Enter valid start and end dates";
  if (end < start) return "The end date cannot be before the start date";
  return null;
}

tournamentRoutes.get("/", async (c) => {
  const db = createDb(c.env.DB);
  const status = c.req.query("status");
  const sport = c.req.query("sport");
  const leagueId = c.req.query("leagueId");
  const leagueCategory = c.req.query("leagueCategory");
  const category = c.req.query("category");

  const conditions = [];
  if (status) conditions.push(eq(tournaments.status, status));
  if (sport) conditions.push(eq(tournaments.sport, sport));
  if (leagueId) conditions.push(eq(tournaments.leagueId, leagueId));
  if (category && category.trim()) conditions.push(eq(tournaments.category, category.trim()));
  if (leagueCategory && leagueCategory.trim()) {
    conditions.push(eq(leagues.category, leagueCategory.trim()));
  }

  const rows = await db
    .select({
      ...getTableColumns(tournaments),
      venueName: venues.name,
      venueCity: venues.city,
      leagueName: leagues.name,
      leagueCode: leagues.code,
      leagueCategory: leagues.category,
    })
    .from(tournaments)
    .leftJoin(venues, eq(tournaments.venueId, venues.id))
    .leftJoin(leagues, eq(tournaments.leagueId, leagues.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(tournaments.startDate))
    .execute();

  return c.json({ success: true, data: rows });
});

tournamentRoutes.get("/mine", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const user = c.get("user");
  const player = await db.select({ id: players.id }).from(players).where(eq(players.userId, user.id)).limit(1).then((rows) => rows[0]);
  if (!player) return c.json({ success: true, data: [] });

  const membership = await db
    .select({ teamId: teamPlayers.teamId })
    .from(teamPlayers)
    .where(and(eq(teamPlayers.playerId, player.id), eq(teamPlayers.isActive, true)))
    .limit(1).then((rows) => rows[0]);
  if (!membership) return c.json({ success: true, data: [] });

  const rows = await db
    .select({
      ...getTableColumns(tournaments),
      teamId: teams.id,
      teamName: teams.name,
      registrationStatus: tournamentTeams.status,
    })
    .from(tournamentTeams)
    .innerJoin(tournaments, eq(tournamentTeams.tournamentId, tournaments.id))
    .innerJoin(teams, eq(tournamentTeams.teamId, teams.id))
    .where(eq(tournamentTeams.teamId, membership.teamId))
    .execute();

  return c.json({ success: true, data: rows });
});

tournamentRoutes.get("/registrations", requireAuth, requireRoles(...ADMIN_ROLES), async (c) => {
  const db = createDb(c.env.DB);
  const status = c.req.query("status");

  const rows = await db
    .select({
      id: tournamentRegistrations.id,
      tournamentId: tournamentRegistrations.tournamentId,
      tournamentName: tournaments.name,
      tournamentSlug: tournaments.slug,
      teamId: tournamentRegistrations.teamId,
      teamName: teams.name,
      userId: tournamentRegistrations.userId,
      userName: users.name,
      userEmail: users.email,
      message: tournamentRegistrations.message,
      status: tournamentRegistrations.status,
      adminNote: tournamentRegistrations.adminNote,
      requestedAt: tournamentRegistrations.requestedAt,
      resolvedAt: tournamentRegistrations.resolvedAt,
    })
    .from(tournamentRegistrations)
    .innerJoin(tournaments, eq(tournamentRegistrations.tournamentId, tournaments.id))
    .innerJoin(teams, eq(tournamentRegistrations.teamId, teams.id))
    .innerJoin(users, eq(tournamentRegistrations.userId, users.id))
    .where(status ? eq(tournamentRegistrations.status, status) : undefined)
    .orderBy(desc(tournamentRegistrations.requestedAt))
    .execute();

  return c.json({ success: true, data: rows });
});

tournamentRoutes.get("/:idOrSlug", async (c) => {
  const db = createDb(c.env.DB);
  const idOrSlug = c.req.param("idOrSlug");

  const row = await db
    .select({
      ...getTableColumns(tournaments),
      venueName: venues.name,
      venueCity: venues.city,
      leagueName: leagues.name,
      leagueCode: leagues.code,
      leagueCategory: leagues.category,
    })
    .from(tournaments)
    .leftJoin(venues, eq(tournaments.venueId, venues.id))
    .leftJoin(leagues, eq(tournaments.leagueId, leagues.id))
    .where(or(eq(tournaments.id, idOrSlug), eq(tournaments.slug, idOrSlug)))
    .limit(1).then((rows) => rows[0]);

  if (!row) {
    return c.json({ success: false, error: { message: "Tournament not found" } }, 404);
  }

  const registeredTeams = await db
    .select({
      id: teams.id,
      name: teams.name,
      shortName: teams.shortName,
      city: teams.city,
      logoUrl: teams.logoUrl,
      captainName: teams.captainName,
    })
    .from(tournamentTeams)
    .innerJoin(teams, eq(tournamentTeams.teamId, teams.id))
    .where(and(eq(tournamentTeams.tournamentId, row.id), eq(tournamentTeams.status, "registered")))
    .execute();

  return c.json({ success: true, data: { ...row, teams: registeredTeams } });
});

tournamentRoutes.get("/:id/registration", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const idOrSlug = c.req.param("id");
  const user = c.get("user");

  const tournament = await db
    .select({ id: tournaments.id })
    .from(tournaments)
    .where(or(eq(tournaments.id, idOrSlug), eq(tournaments.slug, idOrSlug)))
    .limit(1).then((rows) => rows[0]);
  if (!tournament) {
    return c.json({ success: false, error: { message: "Tournament not found" } }, 404);
  }

  const row = await db
    .select()
    .from(tournamentRegistrations)
    .where(and(eq(tournamentRegistrations.tournamentId, tournament.id), eq(tournamentRegistrations.userId, user.id)))
    .limit(1).then((rows) => rows[0]);

  return c.json({ success: true, data: row ?? null });
});

tournamentRoutes.post(
  "/:id/register",
  requireAuth,
  zValidator("json", tournamentRegisterSchema),
  async (c) => {
    const idOrSlug = c.req.param("id");
    const payload = c.req.valid("json");
    const user = c.get("user");
    const db = createDb(c.env.DB);

    const tournament = await db
      .select()
      .from(tournaments)
      .where(or(eq(tournaments.id, idOrSlug), eq(tournaments.slug, idOrSlug)))
      .limit(1).then((rows) => rows[0]);
    if (!tournament) {
      return c.json({ success: false, error: { message: "Tournament not found" } }, 404);
    }
    if (tournament.status === "completed" || tournament.status === "archived") {
      return c.json({ success: false, error: { message: "Registration is closed for this tournament" } }, 409);
    }

    const now = Date.now();
    if (tournament.registrationOpen) {
      const open = new Date(tournament.registrationOpen).getTime();
      if (Number.isFinite(open) && open > now) {
        return c.json({ success: false, error: { message: "Registration has not opened yet" } }, 409);
      }
    }
    if (tournament.registrationClose) {
      const close = new Date(tournament.registrationClose).getTime();
      if (Number.isFinite(close) && close < now) {
        return c.json({ success: false, error: { message: "Registration has closed for this tournament" } }, 409);
      }
    }

    const player = await db.select().from(players).where(eq(players.userId, user.id)).limit(1).then((rows) => rows[0]);
    if (!player) {
      return c.json({ success: false, error: { message: "Create your player profile before registering" } }, 400);
    }
    const account = await db
      .select({ name: users.name, email: users.email, phone: users.phone, avatarUrl: users.avatarUrl })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1).then((rows) => rows[0]);
    const profile = await db.select().from(playerProfiles).where(eq(playerProfiles.userId, user.id)).limit(1).then((rows) => rows[0]);
    const missing = missingProfileFields(account, profile);
    if (missing.length > 0) {
      return c.json(
        {
          success: false,
          error: { message: "Complete your player profile before registering.", missingFields: missing },
        },
        400,
      );
    }

    const membership = await db
      .select({ teamId: teamPlayers.teamId })
      .from(teamPlayers)
      .where(
        and(
          eq(teamPlayers.playerId, player.id),
          eq(teamPlayers.isActive, true),
          payload.teamId ? eq(teamPlayers.teamId, payload.teamId) : undefined,
        ),
      )
      .limit(1).then((rows) => rows[0]);
    if (!membership) {
      return c.json({ success: false, error: { message: "Join a team before registering for a tournament" } }, 400);
    }

    const existing = await db
      .select({ id: tournamentRegistrations.id, status: tournamentRegistrations.status })
      .from(tournamentRegistrations)
      .where(and(eq(tournamentRegistrations.tournamentId, tournament.id), eq(tournamentRegistrations.teamId, membership.teamId)))
      .limit(1).then((rows) => rows[0]);
    if (existing) {
      return c.json(
        { success: false, error: { message: `Your team already has a ${existing.status} registration for this tournament` } },
        409,
      );
    }

    if (tournament.maxTeams) {
      const approved = await db
        .select({ teamId: tournamentTeams.teamId })
        .from(tournamentTeams)
        .where(and(eq(tournamentTeams.tournamentId, tournament.id), eq(tournamentTeams.status, "registered")))
        .execute();
      if (approved.length >= tournament.maxTeams) {
        return c.json({ success: false, error: { message: "This tournament is full" } }, 409);
      }
    }

    const id = crypto.randomUUID();
    const created = await db.transaction(async (tx) => {
      const t = tx as unknown as typeof db;
      const [registration] = await t
        .insert(tournamentRegistrations)
        .values({
          id,
          tournamentId: tournament.id,
          teamId: membership.teamId,
          userId: user.id,
          message: payload.message?.trim() || null,
          status: "pending",
        })
        .returning();

      await logAudit(t, user.id, "request_tournament_registration", "tournament_registration", id, {
        tournamentId: tournament.id,
        teamId: membership.teamId,
      });
      return registration;
    });
    return c.json({ success: true, data: created }, 201);
  },
);

tournamentRoutes.patch(
  "/:id/registrations/:requestId",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", tournamentRegistrationStatusSchema),
  async (c) => {
    const requestId = c.req.param("requestId");
    const payload = c.req.valid("json");
    const actor = c.get("user");
    const db = createDb(c.env.DB);

    const request = await db.select().from(tournamentRegistrations).where(eq(tournamentRegistrations.id, requestId)).limit(1).then((rows) => rows[0]);
    if (!request) {
      return c.json({ success: false, error: { message: "Registration request not found" } }, 404);
    }
    if (request.status !== "pending") {
      return c.json({ success: false, error: { message: "This request has already been resolved" } }, 409);
    }

    if (payload.status === "approved") {
      const existing = await db
        .select({ teamId: tournamentTeams.teamId })
        .from(tournamentTeams)
        .where(and(eq(tournamentTeams.tournamentId, request.tournamentId), eq(tournamentTeams.teamId, request.teamId)))
        .limit(1).then((rows) => rows[0]);
      if (existing) {
        return c.json({ success: false, error: { message: "Team is already registered for this tournament" } }, 409);
      }

      const tournament = await db.select().from(tournaments).where(eq(tournaments.id, request.tournamentId)).limit(1).then((rows) => rows[0]);
      if (!tournament) {
        return c.json({ success: false, error: { message: "Tournament not found" } }, 404);
      }
      if (tournament.maxTeams) {
        const approved = await db
          .select({ teamId: tournamentTeams.teamId })
          .from(tournamentTeams)
          .where(and(eq(tournamentTeams.tournamentId, request.tournamentId), eq(tournamentTeams.status, "registered")))
          .execute();
        if (approved.length >= tournament.maxTeams) {
          return c.json({ success: false, error: { message: "This tournament is full" } }, 409);
        }
      }

    }

    const updated = await db.transaction(async (tx) => {
      const t = tx as unknown as typeof db;
      if (payload.status === "approved") {
        await t.insert(tournamentTeams).values({
          tournamentId: request.tournamentId,
          teamId: request.teamId,
          status: "registered",
        });
      }

      const [row] = await t
        .update(tournamentRegistrations)
        .set({
          status: payload.status,
          adminNote: payload.adminNote?.trim() || null,
          resolvedAt: new Date().toISOString(),
          resolvedBy: actor.id,
        })
        .where(eq(tournamentRegistrations.id, requestId))
        .returning();

      await logAudit(t, actor.id, "resolve_tournament_registration", "tournament_registration", requestId, {
        status: payload.status,
      });
      return row;
    });
    return c.json({ success: true, data: updated });
  },
);

tournamentRoutes.post(
  "/",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", tournamentCreateSchema),
  async (c) => {
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);
    const user = c.get("user");
    const id = crypto.randomUUID();

    const dateError = validateTournamentDates(payload.startDate, payload.endDate);
    if (dateError) {
      return c.json({ success: false, error: { message: dateError } }, 400);
    }

    const created = await db.transaction(async (tx) => {
      const t = tx as unknown as typeof db;
      const [tournament] = await t
        .insert(tournaments)
        .values({
          id,
          organizationId: payload.organizationId ?? null,
          name: payload.name,
          slug: uniqueSlug(payload.name),
          sport: payload.sport,
          format: payload.format,
          status: payload.status,
          startDate: payload.startDate ?? "",
          endDate: payload.endDate ?? "",
          registrationOpen: payload.registrationOpen ?? null,
          registrationClose: payload.registrationClose ?? null,
          venueId: payload.venueId ?? null,
          description: payload.description ?? null,
          prizePool: payload.prizePool ?? null,
          maxTeams: payload.maxTeams ?? null,
          tournamentType: payload.tournamentType ?? null,
          leagueId: payload.leagueId ?? null,
          category: payload.category,
          imageUrl: payload.imageUrl ?? null,
          durationLabel: payload.durationLabel ?? null,
          ballType: payload.ballType,
          oversPerMatch: payload.oversPerMatch,
          maxMatchesPerTeam: payload.maxMatchesPerTeam,
          allowRepeatedOpponents: payload.allowRepeatedOpponents,
          matchDurationMinutes: payload.matchDurationMinutes,
          slotGapMinutes: payload.slotGapMinutes,
          minRestDays: payload.minRestDays,
          groundName: payload.groundName ?? null,
          createdBy: user.id,
        })
        .returning();

      await logAudit(t, user.id, "create", "tournament", id, { name: payload.name });
      return tournament;
    });
    return c.json({ success: true, data: created }, 201);
  },
);

tournamentRoutes.patch(
  "/:id",
  requireAuth,
  requireRoles(...ADMIN_ROLES),
  zValidator("json", tournamentUpdateSchema),
  async (c) => {
    const id = c.req.param("id");
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);

    const existing = await db
      .select({ startDate: tournaments.startDate, endDate: tournaments.endDate })
      .from(tournaments)
      .where(eq(tournaments.id, id))
      .limit(1)
      .then((rows) => rows[0]);
    if (!existing) {
      return c.json({ success: false, error: { message: "Tournament not found" } }, 404);
    }

    const dateError = validateTournamentDates(
      payload.startDate ?? existing.startDate,
      payload.endDate ?? existing.endDate,
    );
    if (dateError) {
      return c.json({ success: false, error: { message: dateError } }, 400);
    }

    const updated = await db.transaction(async (tx) => {
      const t = tx as unknown as typeof db;
      const [row] = await t
        .update(tournaments)
        .set({ ...payload, updatedAt: nowIso() })
        .where(eq(tournaments.id, id))
        .returning();
      if (!row) return null;
      await logAudit(t, c.get("user").id, "update", "tournament", id, payload);
      return row;
    });

    if (!updated) {
      return c.json({ success: false, error: { message: "Tournament not found" } }, 404);
    }

    return c.json({ success: true, data: updated });
  },
);

tournamentRoutes.delete("/:id", requireAuth, requireRoles(...ADMIN_ROLES), async (c) => {
  const id = c.req.param("id");
  const db = createDb(c.env.DB);

  const [deleted] = await db.delete(tournaments).where(eq(tournaments.id, id)).returning({ id: tournaments.id });
  if (!deleted) {
    return c.json({ success: false, error: { message: "Tournament not found" } }, 404);
  }

  await logAudit(db, c.get("user").id, "delete", "tournament", id);
  return c.json({ success: true, data: deleted });
});

tournamentRoutes.post(
  "/:idOrSlug/join",
  requireAuth,
  zValidator("json", tournamentJoinSchema),
  async (c) => {
    const idOrSlug = c.req.param("idOrSlug");
    const payload = c.req.valid("json");
    const user = c.get("user");
    const db = createDb(c.env.DB);

    const tournament = await db
      .select()
      .from(tournaments)
      .where(or(eq(tournaments.id, idOrSlug), eq(tournaments.slug, idOrSlug)))
      .limit(1)
      .then((rows) => rows[0]);

    if (!tournament) {
      return c.json({ success: false, error: { message: "Tournament not found" } }, 404);
    }
    if (tournament.status === "completed" || tournament.status === "cancelled") {
      return c.json({ success: false, error: { message: "Registration is closed for this tournament" } }, 400);
    }

    let player = await db.select().from(players).where(eq(players.userId, user.id)).limit(1).then((rows) => rows[0]);
    if (!player) {
      const account = await db
        .select({ name: users.name, email: users.email, phone: users.phone, avatarUrl: users.avatarUrl })
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1)
        .then((rows) => rows[0]);
      const newPlayerId = crypto.randomUUID();
      const [createdPlayer] = await db
        .insert(players)
        .values({
          id: newPlayerId,
          userId: user.id,
          name: account?.name ?? user.name,
          email: account?.email ?? user.email,
          phone: account?.phone ?? null,
          photoUrl: account?.avatarUrl ?? null,
          role: "batter",
        })
        .returning();
      player = createdPlayer;
    }

    if (payload.role === "captain") {
      const registeredTeams = await db
        .select({ teamId: tournamentTeams.teamId, name: teams.name, captainName: teams.captainName })
        .from(tournamentTeams)
        .innerJoin(teams, eq(tournamentTeams.teamId, teams.id))
        .where(and(eq(tournamentTeams.tournamentId, tournament.id), eq(tournamentTeams.status, "registered")))
        .execute();

      const normalizedTeamName = payload.teamName.trim().toLowerCase();
      if (registeredTeams.some((row) => row.name.trim().toLowerCase() === normalizedTeamName)) {
        return c.json(
          {
            success: false,
            error: { message: "A team with this name is already registered in this tournament. Join it as a Player instead." },
          },
          409,
        );
      }

      // Check if tournament is full BEFORE checking captain rules
      if (tournament.maxTeams && registeredTeams.length >= tournament.maxTeams) {
        return c.json({ success: false, error: { message: "This tournament is full" } }, 409);
      }

      // A user may only captain one team per tournament.
      const myCaptainTeam = registeredTeams.find(
        (row) => row.captainName && row.captainName.trim().toLowerCase() === user.name.trim().toLowerCase(),
      );
      if (myCaptainTeam) {
        return c.json(
          { success: false, error: { message: `You are already the captain of ${myCaptainTeam.name} in this tournament.` } },
          409,
        );
      }

      const shortName =
        payload.teamName
          .replace(/[^a-zA-Z0-9\s]/g, "")
          .trim()
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .slice(0, 4)
          .toUpperCase() || payload.teamName.slice(0, 3).toUpperCase();

      const teamId = crypto.randomUUID();
      const createdTeam = await db.transaction(async (tx) => {
        const t = tx as unknown as typeof db;
        const [team] = await t
          .insert(teams)
          .values({
            id: teamId,
            name: payload.teamName,
            shortName,
            slug: uniqueSlug(payload.teamName),
            city: payload.city?.trim() || "India",
            captainName: user.name,
            logoUrl: payload.teamPhotoUrl ?? null,
            tournamentId: tournament.id,
          })
          .returning();

        await t
          .insert(teamPlayers)
          .values({ teamId, playerId: player.id, isActive: true })
          .onConflictDoNothing();

        await t
          .insert(tournamentTeams)
          .values({ tournamentId: tournament.id, teamId, status: "registered" })
          .onConflictDoNothing();

        const regId = crypto.randomUUID();
        await t.insert(tournamentRegistrations).values({
          id: regId,
          tournamentId: tournament.id,
          teamId,
          userId: user.id,
          message: payload.message?.trim() || null,
          status: "approved",
          resolvedAt: nowIso(),
        });

        await logAudit(t, user.id, "join_tournament_captain", "tournament", tournament.id, {
          teamId,
          teamName: payload.teamName,
        });
        return team;
      });

      return c.json({ success: true, data: { role: "captain", team: createdTeam, tournamentId: tournament.id } }, 201);
    }

    // role === "player"
    const team = await db.select().from(teams).where(eq(teams.id, payload.teamId)).limit(1).then((rows) => rows[0]);
    if (!team) {
      return c.json({ success: false, error: { message: "Selected team not found" } }, 404);
    }

    const existingMembership = await db
      .select()
      .from(teamPlayers)
      .where(and(eq(teamPlayers.teamId, team.id), eq(teamPlayers.playerId, player.id), eq(teamPlayers.isActive, true)))
      .limit(1)
      .then((rows) => rows[0]);

    if (existingMembership) {
      return c.json({ success: false, error: { message: `You are already a member of ${team.name}` } }, 409);
    }

    // Enforce team roster limit (up to team.maxPlayers or 40)
    const activeRoster = await db
      .select({ playerId: teamPlayers.playerId })
      .from(teamPlayers)
      .where(and(eq(teamPlayers.teamId, team.id), eq(teamPlayers.isActive, true)))
      .execute();
    const maxAllowed = team.maxPlayers ?? 40;
    if (activeRoster.length >= maxAllowed) {
      return c.json({ success: false, error: { message: `${team.name} has reached the ${maxAllowed}-player roster limit.` } }, 409);
    }

    await db.transaction(async (tx) => {
      const t = tx as unknown as typeof db;
      await t
        .insert(teamPlayers)
        .values({ teamId: team.id, playerId: player.id, isActive: true })
        .onConflictDoUpdate({
          target: [teamPlayers.teamId, teamPlayers.playerId],
          set: { isActive: true, leftAt: null },
        });

      await t
        .insert(tournamentTeams)
        .values({ tournamentId: tournament.id, teamId: team.id, status: "registered" })
        .onConflictDoNothing();

      await logAudit(t, user.id, "join_tournament_player", "tournament", tournament.id, {
        teamId: team.id,
        teamName: team.name,
      });
    });

    return c.json({ success: true, data: { role: "player", team, tournamentId: tournament.id } }, 201);
  },
);
