import { zValidator } from "@hono/zod-validator";
import { eq } from "drizzle-orm";
import { Hono } from "hono";

import { createDb } from "../db/client.js";
import { playerProfiles, players, roles, userRoles, users } from "../db/schema.js";
import { logAudit } from "../lib/audit.js";
import {
  passwordHashFingerprint,
  signPasswordResetToken,
  signToken,
  verifyPasswordResetToken,
} from "../lib/jwt.js";
import { sendPasswordResetEmail } from "../lib/mailer.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { styleFromRole } from "../lib/player-sync.js";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from "../lib/schemas.js";
import { requireAuth } from "../middleware/auth.js";
import { rateLimit } from "../middleware/rate-limit.js";
import type { AppEnv } from "../types.js";

export const authRoutes = new Hono<AppEnv>();

const authRateLimit = rateLimit({ prefix: "auth", max: 20, windowMs: 15 * 60 * 1000 });
const forgotPasswordRateLimit = rateLimit({ prefix: "forgot-password", max: 5, windowMs: 15 * 60 * 1000 });

function resetBaseUrl(origin: string | undefined): string {
  const value = origin?.trim();
  if (value && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(value)) {
    return value.replace(/\/+$/, "");
  }
  return "https://acticossportsandevents.com";
}

authRoutes.get("/roles", async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db.select().from(roles).execute();
  return c.json({ success: true, data: rows.filter((role) => role.key !== "scorer") });
});

authRoutes.post("/register", authRateLimit, zValidator("json", registerSchema), async (c) => {
  const payload = c.req.valid("json");
  const db = createDb(c.env.DB);
  const email = payload.email.toLowerCase();

  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1).then((rows) => rows[0]);
  if (existing) {
    return c.json({ success: false, error: { message: "Email already registered" } }, 409);
  }

  const roleKey = payload.role ?? "fan";
  const role = await db.select().from(roles).where(eq(roles.key, roleKey)).limit(1).then((rows) => rows[0]);
  if (!role) {
    return c.json({ success: false, error: { message: "Invalid role" } }, 400);
  }

  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(payload.password);

  await db.insert(users).values({
    id,
    name: payload.name,
    email,
    passwordHash,
    phone: payload.phone ?? null,
  });
  await db.insert(userRoles).values({ userId: id, roleId: role.id });

  if (roleKey === "player") {
    await db.insert(players).values({
      id: crypto.randomUUID(),
      userId: id,
      name: payload.name,
      role: "batter",
      email,
      phone: payload.phone ?? null,
    });
    await db.insert(playerProfiles).values({
      userId: id,
      playingStyle: styleFromRole("batter"),
    });
  }

  const token = await signToken(c.env.JWT_SECRET, {
    id,
    email,
    name: payload.name,
    roles: [roleKey],
  });

  return c.json(
    {
      success: true,
      data: {
        token,
        user: { id, name: payload.name, email, phone: payload.phone ?? null, roles: [roleKey] },
      },
    },
    201,
  );
});

authRoutes.post(
  "/login",
  authRateLimit,
  zValidator("json", loginSchema, (result, c) => {
    if (!result.success) {
      const issue = result.error.issues[0];
      return c.json(
        {
          success: false,
          error: { message: issue?.message || "Enter a valid email address and password" },
        },
        400,
      );
    }
  }),
  async (c) => {
    const payload = c.req.valid("json");
    const db = createDb(c.env.DB);
    const email = payload.email.trim().toLowerCase();

    const user = await db.select().from(users).where(eq(users.email, email)).limit(1).then((rows) => rows[0]);
    if (!user || !user.isActive) {
      return c.json({ success: false, error: { message: "Invalid email or password" } }, 401);
    }

    const passwordOk = await verifyPassword(payload.password, user.passwordHash);
    if (!passwordOk) {
      return c.json({ success: false, error: { message: "Invalid email or password" } }, 401);
    }

    const roleRows = await db
      .select({ key: roles.key })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id))
      .where(eq(userRoles.userId, user.id))
      .execute();
    const roleKeys = roleRows.map((row) => row.key);

    const token = await signToken(c.env.JWT_SECRET, {
      id: user.id,
      email: user.email,
      name: user.name,
      roles: roleKeys,
    });

    return c.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          roles: roleKeys,
        },
      },
    });
  },
);

authRoutes.post(
  "/forgot-password",
  forgotPasswordRateLimit,
  zValidator("json", forgotPasswordSchema, (result, c) => {
    if (!result.success) {
      return c.json({ success: false, error: { message: result.error.issues[0]?.message || "Enter a valid email address" } }, 400);
    }
  }),
  async (c) => {
    const payload = c.req.valid("json");
    const email = payload.email.trim().toLowerCase();
    const db = createDb(c.env.DB);

    const user = await db
      .select({ id: users.id, name: users.name, email: users.email, passwordHash: users.passwordHash, isActive: users.isActive })
      .from(users)
      .where(eq(users.email, email))
      .limit(1)
      .then((rows) => rows[0]);

    if (user && user.isActive) {
      const token = await signPasswordResetToken(c.env.JWT_SECRET, { id: user.id, email: user.email }, user.passwordHash);
      const resetUrl = `${resetBaseUrl(c.req.header("origin"))}/reset-password?token=${encodeURIComponent(token)}`;
      const result = await sendPasswordResetEmail(c.env, {
        name: user.name,
        email: user.email,
        resetUrl,
      });
      if (!result.sent) {
        console.warn(`[auth] Password reset email not delivered via ${result.provider}${result.error ? `: ${result.error}` : ""}`);
      }
    }

    return c.json({
      success: true,
      data: { message: "If an account exists for that email, a password reset link has been sent." },
    });
  },
);

authRoutes.post(
  "/reset-password",
  authRateLimit,
  zValidator("json", resetPasswordSchema, (result, c) => {
    if (!result.success) {
      return c.json({ success: false, error: { message: result.error.issues[0]?.message || "Enter a valid new password" } }, 400);
    }
  }),
  async (c) => {
    const payload = c.req.valid("json");
    const verified = await verifyPasswordResetToken(c.env.JWT_SECRET, payload.token);
    if (!verified) {
      return c.json({ success: false, error: { message: "This password reset link is invalid or has expired." } }, 400);
    }

    const db = createDb(c.env.DB);
    const user = await db.select().from(users).where(eq(users.id, verified.userId)).limit(1).then((rows) => rows[0]);
    if (!user || !user.isActive || user.email.toLowerCase() !== verified.email.toLowerCase()) {
      return c.json({ success: false, error: { message: "This password reset link is invalid or has expired." } }, 400);
    }

    const currentFingerprint = await passwordHashFingerprint(user.passwordHash);
    if (currentFingerprint !== verified.fingerprint) {
      return c.json({ success: false, error: { message: "This password reset link has already been used or is no longer valid." } }, 400);
    }

    const passwordHash = await hashPassword(payload.password);
    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date().toISOString() })
      .where(eq(users.id, user.id));
    await logAudit(db, user.id, "reset_password", "user", user.id, { via: "email_link" });

    return c.json({ success: true, data: { message: "Your password has been updated successfully." } });
  },
);

authRoutes.get("/me", requireAuth, async (c) => {
  const authUser = c.get("user");
  const db = createDb(c.env.DB);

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
    .where(eq(users.id, authUser.id))
    .limit(1).then((rows) => rows[0]);

  if (!user) {
    return c.json({ success: false, error: { message: "User not found" } }, 404);
  }

  const roleRows = await db
    .select({ key: roles.key, name: roles.name })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, user.id))
    .execute();

  return c.json({ success: true, data: { ...user, roles: roleRows } });
});
