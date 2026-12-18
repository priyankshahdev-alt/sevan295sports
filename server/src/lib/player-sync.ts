import { eq } from "drizzle-orm";

import type { Db } from "../db/client.js";
import { playerProfiles, users } from "../db/schema.js";

const roleStyles: Record<string, string> = {
  batter: "Batsman",
  bowler: "Bowler",
  all_rounder: "All-rounder",
  wicketkeeper: "Wicketkeeper",
};

const styleRoles: Record<string, string> = {
  batsman: "batter",
  batter: "batter",
  bowler: "bowler",
  all_rounder: "all_rounder",
  allrounder: "all_rounder",
  wicketkeeper: "wicketkeeper",
  wicket_keeper: "wicketkeeper",
};

export function styleFromRole(role: string | null | undefined) {
  if (!role) return undefined;
  return roleStyles[role] ?? undefined;
}

export function roleFromStyle(style: string | null | undefined) {
  if (!style) return undefined;
  const key = style.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return styleRoles[key] ?? undefined;
}

type UserSyncFields = {
  name?: string;
  email?: string;
  phone?: string | null;
  avatarUrl?: string | null;
};

export async function syncLinkedUser(db: Db, userId: string | null | undefined, fields: UserSyncFields) {
  if (!userId) return;
  const updates: Partial<typeof users.$inferInsert> = {};
  if (fields.name !== undefined && fields.name.trim()) updates.name = fields.name.trim();
  if (fields.email !== undefined && fields.email.trim()) updates.email = fields.email.trim().toLowerCase();
  if (fields.phone !== undefined) updates.phone = fields.phone?.trim() || null;
  if (fields.avatarUrl !== undefined) updates.avatarUrl = fields.avatarUrl || null;
  if (Object.keys(updates).length === 0) return;
  updates.updatedAt = new Date().toISOString();
  await db.update(users).set(updates).where(eq(users.id, userId));
}

type ProfileSyncFields = {
  dateOfBirth?: string | null;
  bloodGroup?: string | null;
  instagram?: string | null;
  emergencyContactName?: string | null;
  emergencyContactNumber?: string | null;
  alternativeNumber?: string | null;
  playingStyle?: string | null;
  jerseyNumber?: string | null;
  jerseyName?: string | null;
  sleeveType?: string | null;
  tshirtSize?: string | null;
  trackPantSize?: string | null;
};

export async function syncLinkedProfile(db: Db, userId: string | null | undefined, fields: ProfileSyncFields) {
  if (!userId) return;
  const values: Partial<typeof playerProfiles.$inferInsert> = {};
  if (fields.dateOfBirth !== undefined) values.dateOfBirth = fields.dateOfBirth;
  if (fields.bloodGroup !== undefined) values.bloodGroup = fields.bloodGroup;
  if (fields.instagram !== undefined) values.instagram = fields.instagram;
  if (fields.emergencyContactName !== undefined) values.emergencyContactName = fields.emergencyContactName;
  if (fields.emergencyContactNumber !== undefined) values.emergencyContactNumber = fields.emergencyContactNumber;
  if (fields.alternativeNumber !== undefined) values.alternativeNumber = fields.alternativeNumber;
  if (fields.playingStyle !== undefined) values.playingStyle = fields.playingStyle;
  if (fields.jerseyNumber !== undefined) values.jerseyNumber = fields.jerseyNumber;
  if (fields.jerseyName !== undefined) values.jerseyName = fields.jerseyName;
  if (fields.sleeveType !== undefined) values.sleeveType = fields.sleeveType;
  if (fields.tshirtSize !== undefined) values.tshirtSize = fields.tshirtSize;
  if (fields.trackPantSize !== undefined) values.trackPantSize = fields.trackPantSize;
  if (Object.keys(values).length === 0) return;

  const updatedAt = new Date().toISOString();
  const existing = await db.select({ userId: playerProfiles.userId }).from(playerProfiles).where(eq(playerProfiles.userId, userId)).limit(1).then((rows) => rows[0]);
  if (existing) {
    await db.update(playerProfiles).set({ ...values, updatedAt }).where(eq(playerProfiles.userId, userId));
  } else {
    await db.insert(playerProfiles).values({ userId, ...values, updatedAt });
  }
}
