import { jwtVerify, SignJWT } from "jose";

import type { AuthUser } from "../types.js";

const encoder = new TextEncoder();

export async function signToken(secret: string, user: AuthUser): Promise<string> {
  return new SignJWT({ email: user.email, name: user.name, roles: user.roles })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(encoder.encode(secret));
}

export async function verifyToken(secret: string, token: string): Promise<AuthUser> {
  const { payload } = await jwtVerify(token, encoder.encode(secret));
  const roles = Array.isArray(payload.roles) ? payload.roles.map((role) => String(role)) : [];

  return {
    id: String(payload.sub),
    email: String(payload.email),
    name: String(payload.name),
    roles,
  };
}

export async function passwordHashFingerprint(passwordHash: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(passwordHash));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
}

export async function signPasswordResetToken(
  secret: string,
  user: { id: string; email: string },
  passwordHash: string,
): Promise<string> {
  const fingerprint = await passwordHashFingerprint(passwordHash);
  return new SignJWT({ purpose: "password_reset", email: user.email, fingerprint })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("30m")
    .sign(encoder.encode(secret));
}

export type PasswordResetTokenPayload = {
  userId: string;
  email: string;
  fingerprint: string;
};

export async function verifyPasswordResetToken(
  secret: string,
  token: string,
): Promise<PasswordResetTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, encoder.encode(secret));
    if (payload.purpose !== "password_reset") return null;
    const userId = String(payload.sub ?? "");
    const email = String(payload.email ?? "");
    const fingerprint = String(payload.fingerprint ?? "");
    if (!userId || !email || !fingerprint) return null;
    return { userId, email, fingerprint };
  } catch {
    return null;
  }
}
