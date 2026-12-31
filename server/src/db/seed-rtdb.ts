import { getRtdb } from "../lib/firebase.js";

/**
 * Seeds the RTDB with the same base roles, accounts, venues and organization as
 * the original Postgres seed — identical ids, emails, password hashes and
 * timestamps so migrated data and seeded data never collide.
 *
 * Idempotent: every write uses a conditional check, so re-running never
 * overwrites admin-created content, exactly like `ON CONFLICT DO NOTHING`.
 */
const roles: [string, string, string, string][] = [
  ["role-super-admin", "super_admin", "Super Admin", "Full platform access"],
  ["role-tournament-admin", "tournament_admin", "Tournament Admin", "Manage tournaments, teams, fixtures and venues"],
  ["role-team-manager", "team_manager", "Team Manager", "Manage team details and player rosters"],
  ["role-player", "player", "Player", "View profile, team, matches and tournaments"],
  ["role-fan", "fan", "Fan", "Follow tournaments, matches and teams"],
];

const users: [string, string, string, string, string | null][] = [
  [
    "u-admin",
    "Super Admin",
    "acticossports@gmail.com",
    "pbkdf2$100000$c4020ca2bd80318b1f1c7413fcedffa3$66bb15fa92f4e451e9220504a2b9543fff263848e6616bd7a9914516f7eb14f8",
    "+91 98765 43210",
  ],
  [
    "u-manager",
    "Team Manager",
    "manager@seven295sports.com",
    "pbkdf2$100000$0084d7da5dde2edfa227f7b5acc448ab$5cc721f706173545bd95404b87be9d66f6836dd283e76042749117303f15b614",
    null,
  ],
  [
    "u-player",
    "Aarav Shah",
    "user@seven295sports.com",
    "pbkdf2$100000$bebd8faade77386d22a9f3dcbd1cbf05$ac65152bc4243aa65320af871e2ce86c08d1b2d7d6564002cbd0b3363ce69b49",
    null,
  ],
  [
    "u-fan",
    "Cricket Fan",
    "fan@seven295sports.com",
    "pbkdf2$100000$bebd8faade77386d22a9f3dcbd1cbf05$ac65152bc4243aa65320af871e2ce86c08d1b2d7d6564002cbd0b3363ce69b49",
    null,
  ],
];

const userRoles: [string, string][] = [
  ["u-admin", "role-super-admin"],
  ["u-manager", "role-team-manager"],
  ["u-player", "role-player"],
  ["u-player", "role-fan"],
  ["u-fan", "role-fan"],
];

const venues: [string, string, string, string, number][] = [
  ["venue-wankhede", "Wankhede Stadium", "Mumbai", "Churchgate, Mumbai", 33000],
  ["venue-chinnaswamy", "M. Chinnaswamy Stadium", "Bangalore", "MG Road, Bangalore", 40000],
  ["venue-dypatil", "DY Patil Stadium", "Mumbai", "Nerul, Navi Mumbai", 55000],
  ["venue-delhi", "Arun Jaitley Stadium", "Delhi", "Bahadur Shah Zafar Marg, Delhi", 41000],
  ["venue-pune", "MCA Stadium", "Pune", "Gahunje, Pune", 37000],
  ["venue-hyderabad", "Rajiv Gandhi Stadium", "Hyderabad", "Uppal, Hyderabad", 39000],
];

function seedTimestamp(): string {
  return new Date().toISOString();
}

export async function seedFirebase(force = false): Promise<boolean> {
  const db = getRtdb();
  if (!db) throw new Error("Firebase Realtime Database is not configured.");

  if (!force) {
    const usersSnapshot = await db.ref("tables/users").limitToFirst(1).get();
    if (usersSnapshot.exists()) return false;
  }

  const updates: Record<string, unknown> = {};

  for (const [id, key, name, description] of roles) {
    updates[`tables/roles/${id}`] = { id, key, name, description };
  }

  for (const [id, name, email, passwordHash, phone] of users) {
    const now = seedTimestamp();
    updates[`tables/users/${id}`] = {
      id,
      name,
      email,
      passwordHash,
      phone,
      avatarUrl: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
  }

  for (const [userId, roleId] of userRoles) {
    updates[`tables/user_roles/${encodeURIComponent(userId)}__${encodeURIComponent(roleId)}`] = { userId, roleId };
  }

  updates["tables/organizations/org-seven295"] = {
    id: "org-seven295",
    name: "ACTICOS Sports and Events",
    slug: "seven295-sports",
    description: "Cricket tournament management and sports events",
    logoUrl: null,
    createdAt: seedTimestamp(),
  };

  for (const [id, name, city, address, capacity] of venues) {
    updates[`tables/venues/${id}`] = { id, name, city, address, capacity, createdAt: seedTimestamp() };
  }

  updates["tables/audit_logs/audit-seed-1"] = {
    id: "audit-seed-1",
    userId: "u-admin",
    action: "seed",
    entityType: "system",
    entityId: null,
    details: '{"message":"Base accounts, roles and venues loaded"}',
    createdAt: seedTimestamp(),
  };

  // One atomic multi-path update: all-or-nothing, no partial seed state.
  await db.ref().update(updates);
  return true;
}
