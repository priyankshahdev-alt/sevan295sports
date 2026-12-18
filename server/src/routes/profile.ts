import { zValidator } from "@hono/zod-validator";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";

import { createDb } from "../db/client.js";
import { playerProfiles, players, profileEditRequests, roles, userRoles, users } from "../db/schema.js";
import { logAudit } from "../lib/audit.js";
import { isPlayerAccount, missingProfileFields, profileStatus } from "../lib/profile-status.js";
import { roleFromStyle } from "../lib/player-sync.js";
import { requireAuth } from "../middleware/auth.js";
import type { AppEnv } from "../types.js";

const profileSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  email: z.string().email().max(160).optional(),
  phone: z.string().max(40).nullable().optional(),
  avatarUrl: z.string().max(600000).nullable().optional(),
  playerInitials: z.string().max(10).nullable().optional(),
  dateOfBirth: z.string().max(20).nullable().optional(),
  bloodGroup: z.string().max(10).nullable().optional(),
  instagram: z.string().max(80).nullable().optional(),
  emergencyContactName: z.string().max(120).nullable().optional(),
  emergencyContactNumber: z.string().max(40).nullable().optional(),
  alternativeNumber: z.string().max(40).nullable().optional(),
  playingStyle: z.string().max(40).nullable().optional(),
  jerseyNumber: z.string().max(10).nullable().optional(),
  jerseyName: z.string().max(40).nullable().optional(),
  sleeveType: z.string().max(40).nullable().optional(),
  tshirtSize: z.string().max(20).nullable().optional(),
  trackPantSize: z.string().max(20).nullable().optional(),
});

const editRequestSchema = z.object({
  message: z.string().max(1000).optional(),
});

async function readProfile(db: ReturnType<typeof createDb>, userId: string) {
  const user = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      avatarUrl: users.avatarUrl,
      isActive: users.isActive,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1).then((rows) => rows[0]);

  const profile = await db.select().from(playerProfiles).where(eq(playerProfiles.userId, userId)).limit(1).then((rows) => rows[0]);
  const roleRows = await db
    .select({ key: roles.key })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, userId))
    .execute();
  const roleKeys = roleRows.map((row) => row.key);
  const status = profileStatus(roleKeys, user, profile);
  const request = await db
    .select()
    .from(profileEditRequests)
    .where(eq(profileEditRequests.userId, userId))
    .orderBy(desc(profileEditRequests.requestedAt))
    .limit(1)
    .then((rows) => rows[0]);

  return { user, profile: profile ?? null, status, request: request ?? null };
}

export const profileRoutes = new Hono<AppEnv>();

profileRoutes.get("/", requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const data = await readProfile(db, c.get("user").id);
  if (!data.user) {
    return c.json({ success: false, error: { message: "User not found" } }, 404);
  }
  return c.json({ success: true, data });
});

profileRoutes.post("/edit-request", requireAuth, zValidator("json", editRequestSchema), async (c) => {
  const payload = c.req.valid("json");
  const user = c.get("user");
  if (!isPlayerAccount(user.roles)) {
    return c.json({ success: false, error: { message: "Only players can request a profile edit" } }, 403);
  }

  const db = createDb(c.env.DB);
  const profile = await db.select().from(playerProfiles).where(eq(playerProfiles.userId, user.id)).limit(1).then((rows) => rows[0]);
  if (!profile?.profileEditUsed) {
    return c.json({ success: false, error: { message: "Profile edit is already available" } }, 400);
  }

  const pending = await db
    .select({ id: profileEditRequests.id })
    .from(profileEditRequests)
    .where(and(eq(profileEditRequests.userId, user.id), eq(profileEditRequests.status, "pending")))
    .limit(1).then((rows) => rows[0]);
  if (pending) {
    return c.json({ success: false, error: { message: "An edit request is already pending" } }, 409);
  }

  const id = crypto.randomUUID();
  const [created] = await db
    .insert(profileEditRequests)
    .values({
      id,
      userId: user.id,
      message: payload.message?.trim() || null,
      status: "pending",
    })
    .returning();

  await logAudit(db, user.id, "request_profile_edit", "profile_edit_request", id, { message: payload.message });
  return c.json({ success: true, data: created }, 201);
});

profileRoutes.patch("/", requireAuth, zValidator("json", profileSchema), async (c) => {
  const payload = c.req.valid("json");
  const db = createDb(c.env.DB);
  const userId = c.get("user").id;
  const current = await readProfile(db, userId);
  if (!current.user) {
    return c.json({ success: false, error: { message: "User not found" } }, 404);
  }

  const isPlayer = current.status.isPlayer;
  if (isPlayer && current.profile?.profileEditUsed) {
    return c.json({ success: false, error: { message: "Profile already submitted. Please contact Super Admin for another edit." } }, 403);
  }

  if (payload.email) {
    const email = payload.email.toLowerCase();
    const conflict = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1).then((rows) => rows[0]);
    if (conflict && conflict.id !== userId) {
      return c.json({ success: false, error: { message: "That email is already in use" } }, 409);
    }
  }

  const proposedUser = {
    name: payload.name ?? current.user.name,
    email: payload.email ?? current.user.email,
    phone: payload.phone !== undefined ? payload.phone : current.user.phone,
    avatarUrl: payload.avatarUrl !== undefined ? payload.avatarUrl : current.user.avatarUrl,
  };
  const existing = current.profile;
  const proposedProfile = {
    playerInitials: payload.playerInitials !== undefined ? payload.playerInitials : existing?.playerInitials ?? null,
    dateOfBirth: payload.dateOfBirth !== undefined ? payload.dateOfBirth : existing?.dateOfBirth ?? null,
    bloodGroup: payload.bloodGroup !== undefined ? payload.bloodGroup : existing?.bloodGroup ?? null,
    instagram: payload.instagram !== undefined ? payload.instagram : existing?.instagram ?? null,
    emergencyContactName:
      payload.emergencyContactName !== undefined ? payload.emergencyContactName : existing?.emergencyContactName ?? null,
    emergencyContactNumber:
      payload.emergencyContactNumber !== undefined
        ? payload.emergencyContactNumber
        : existing?.emergencyContactNumber ?? null,
    alternativeNumber:
      payload.alternativeNumber !== undefined ? payload.alternativeNumber : existing?.alternativeNumber ?? null,
    playingStyle: payload.playingStyle !== undefined ? payload.playingStyle : existing?.playingStyle ?? null,
    jerseyNumber: payload.jerseyNumber !== undefined ? payload.jerseyNumber : existing?.jerseyNumber ?? null,
    jerseyName: payload.jerseyName !== undefined ? payload.jerseyName : existing?.jerseyName ?? null,
    sleeveType: payload.sleeveType !== undefined ? payload.sleeveType : existing?.sleeveType ?? null,
    tshirtSize: payload.tshirtSize !== undefined ? payload.tshirtSize : existing?.tshirtSize ?? null,
    trackPantSize: payload.trackPantSize !== undefined ? payload.trackPantSize : existing?.trackPantSize ?? null,
  };

  if (isPlayer) {
    const missing = missingProfileFields(proposedUser, proposedProfile);
    if (missing.length > 0) {
      return c.json(
        {
          success: false,
          error: {
            message: "Please complete all mandatory profile fields before saving.",
            missingFields: missing,
          },
        },
        400,
      );
    }
  }

  const data = await db.transaction(async (tx) => {
    const t = tx as unknown as typeof db;
    const userUpdates: {
      name?: string;
      email?: string;
      phone?: string | null;
      avatarUrl?: string | null;
      updatedAt?: string;
    } = {};
    if (payload.name !== undefined) userUpdates.name = payload.name;
    if (payload.email !== undefined) userUpdates.email = payload.email.toLowerCase();
    if (payload.phone !== undefined) userUpdates.phone = payload.phone;
    if (payload.avatarUrl !== undefined) userUpdates.avatarUrl = payload.avatarUrl;
    if (Object.keys(userUpdates).length > 0) {
      userUpdates.updatedAt = new Date().toISOString();
      await t.update(users).set(userUpdates).where(eq(users.id, userId));
    }

    const profileEditUsed = isPlayer ? true : existing?.profileEditUsed ?? false;
    const profileCompletedAt = isPlayer
      ? existing?.profileCompletedAt ?? new Date().toISOString()
      : existing?.profileCompletedAt ?? null;
    const profileValues = {
      userId,
      ...proposedProfile,
      profileEditUsed,
      profileCompletedAt,
      updatedAt: new Date().toISOString(),
    };

    await t
      .insert(playerProfiles)
      .values(profileValues)
      .onConflictDoUpdate({
        target: playerProfiles.userId,
        set: {
          ...proposedProfile,
          profileEditUsed,
          profileCompletedAt,
          updatedAt: profileValues.updatedAt,
        },
      });

    const linkedPlayer = await t.select({ id: players.id }).from(players).where(eq(players.userId, userId)).limit(1).then((rows) => rows[0]);
    if (linkedPlayer) {
      const playerUpdates: Partial<typeof players.$inferInsert> = {};
      if (payload.name !== undefined) playerUpdates.name = payload.name;
      if (payload.email !== undefined) playerUpdates.email = payload.email.toLowerCase();
      if (payload.phone !== undefined) playerUpdates.phone = payload.phone;
      if (payload.avatarUrl !== undefined) playerUpdates.photoUrl = payload.avatarUrl;
      if (payload.dateOfBirth !== undefined) playerUpdates.dateOfBirth = payload.dateOfBirth;
      if (payload.bloodGroup !== undefined) playerUpdates.bloodGroup = payload.bloodGroup;
      if (payload.instagram !== undefined) playerUpdates.instagram = payload.instagram;
      if (payload.emergencyContactName !== undefined) playerUpdates.emergencyContactName = payload.emergencyContactName;
      if (payload.emergencyContactNumber !== undefined) {
        playerUpdates.emergencyContactNumber = payload.emergencyContactNumber;
      }
      if (payload.alternativeNumber !== undefined) {
        playerUpdates.alternativeNumber = payload.alternativeNumber;
      }
      if (payload.jerseyNumber !== undefined) playerUpdates.jerseyNumber = payload.jerseyNumber;
      if (payload.jerseyName !== undefined) playerUpdates.jerseyName = payload.jerseyName;
      if (payload.sleeveType !== undefined) playerUpdates.sleeveType = payload.sleeveType;
      if (payload.tshirtSize !== undefined) playerUpdates.tshirtSize = payload.tshirtSize;
      if (payload.trackPantSize !== undefined) playerUpdates.trackPantSize = payload.trackPantSize;
      if (payload.playingStyle !== undefined) {
        const role = roleFromStyle(payload.playingStyle);
        if (role) playerUpdates.role = role;
      }
      if (Object.keys(playerUpdates).length > 0) {
        await t.update(players).set(playerUpdates).where(eq(players.userId, userId));
      }
    }

    await logAudit(t, userId, "update", "player_profile", userId, { name: payload.name });
    return readProfile(t, userId);
  });
  return c.json({ success: true, data });
});
