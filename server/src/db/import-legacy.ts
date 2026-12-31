import { eq } from "drizzle-orm";

import { createDb } from "./client.js";
import { leagues, news, siteSettings, tournaments, venues } from "./schema.js";

const IMPORT_MARKER_KEY = "legacy_import_completed";

const LEGACY_API = process.env.LEGACY_API_BASE ?? "https://seven295sports-api.digitalmrk990.workers.dev";

async function fetchRows<T>(path: string): Promise<T[]> {
  const response = await fetch(`${LEGACY_API}/api/${path}`, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`${path} request failed (${response.status})`);
  const payload = (await response.json()) as { data?: T[] };
  return Array.isArray(payload.data) ? payload.data : [];
}

type LegacyLeague = {
  id: string;
  code: string;
  name: string;
  fullName: string;
  slug: string;
  category: string;
  logoUrl: string | null;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type LegacyTournament = {
  id: string;
  name: string;
  slug: string;
  sport: string;
  format: string;
  status: string;
  startDate: string;
  endDate: string;
  registrationOpen: string | null;
  registrationClose: string | null;
  venueId: string | null;
  description: string | null;
  prizePool: string | null;
  maxTeams: number | null;
  tournamentType: string | null;
  leagueId: string | null;
  category: "open" | "corporate";
  imageUrl: string | null;
  durationLabel: string | null;
  ballType: string;
  oversPerMatch: number;
  maxMatchesPerTeam: number;
  allowRepeatedOpponents: boolean;
  groundName: string | null;
  createdAt: string;
  updatedAt: string;
};

type LegacyVenue = {
  id: string;
  name: string;
  city: string;
  address: string | null;
  capacity: number | null;
  createdAt: string;
};

type LegacyNews = {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string | null;
  body: string | null;
  imageUrl: string | null;
  published: boolean;
  publishedAt: string | null;
  authorId: string | null;
  createdAt: string;
};

const db = createDb();

async function importLegacy() {
  const [legacyLeagues, legacyTournaments, legacyVenues, legacyNews] = await Promise.all([
    fetchRows<LegacyLeague>("leagues"),
    fetchRows<LegacyTournament>("tournaments"),
    fetchRows<LegacyVenue>("venues"),
    fetchRows<LegacyNews>("news"),
  ]);

  if (legacyVenues.length > 0) {
    await db
      .insert(venues)
      .values(
        legacyVenues.map((venue) => ({
          id: venue.id,
          name: venue.name,
          city: venue.city,
          address: venue.address,
          capacity: venue.capacity,
          createdAt: venue.createdAt,
        })),
      )
      .onConflictDoNothing()
      .execute();
  }

  if (legacyLeagues.length > 0) {
    await db
      .insert(leagues)
      .values(legacyLeagues.map((league) => ({ ...league })))
      .onConflictDoNothing()
      .execute();
  }

  if (legacyTournaments.length > 0) {
    await db
      .insert(tournaments)
      .values(
        legacyTournaments.map((tournament) => ({
          id: tournament.id,
          organizationId: null,
          name: tournament.name,
          slug: tournament.slug,
          sport: tournament.sport,
          format: tournament.format,
          status: tournament.status,
          startDate: tournament.startDate,
          endDate: tournament.endDate,
          registrationOpen: tournament.registrationOpen,
          registrationClose: tournament.registrationClose,
          venueId: tournament.venueId,
          description: tournament.description,
          prizePool: tournament.prizePool,
          maxTeams: tournament.maxTeams,
          tournamentType: tournament.tournamentType,
          leagueId: tournament.leagueId,
          category: tournament.category,
          imageUrl: tournament.imageUrl,
          durationLabel: tournament.durationLabel,
          ballType: tournament.ballType,
          oversPerMatch: tournament.oversPerMatch,
          maxMatchesPerTeam: tournament.maxMatchesPerTeam,
          allowRepeatedOpponents: tournament.allowRepeatedOpponents,
          groundName: tournament.groundName,
          createdAt: tournament.createdAt,
          updatedAt: tournament.updatedAt,
        })),
      )
      .onConflictDoNothing()
      .execute();
  }

  if (legacyNews.length > 0) {
    await db
      .insert(news)
      .values(
        legacyNews.map((item) => ({
          id: item.id,
          title: item.title,
          slug: item.slug,
          category: item.category,
          excerpt: item.excerpt,
          body: item.body,
          imageUrl: item.imageUrl,
          published: item.published,
          publishedAt: item.publishedAt,
          authorId: null,
          createdAt: item.createdAt,
        })),
      )
      .onConflictDoNothing()
      .execute();
  }

  console.log(
    `Imported ${legacyLeagues.length} leagues, ${legacyTournaments.length} tournaments, ${legacyVenues.length} venues and ${legacyNews.length} news items.`,
  );
}

try {
  // The legacy import is a one-time migration. Running it again used to
  // re-create rows the admin had deleted, so the completion marker makes it a
  // hard no-op after the first successful run.
  const existing = await db
    .select({ key: siteSettings.key })
    .from(siteSettings)
    .where(eq(siteSettings.key, IMPORT_MARKER_KEY))
    .limit(1)
    .then((rows) => rows[0]);

  if (existing) {
    console.log("[import-legacy] Import already completed once. Skipping so admin-deleted data is not restored.");
  } else {
    await importLegacy();
    await db
      .insert(siteSettings)
      .values({ key: IMPORT_MARKER_KEY, value: new Date().toISOString() })
      .onConflictDoUpdate({ target: siteSettings.key, set: { value: new Date().toISOString() } });
  }
} finally {
  const { getRtdb } = await import("../lib/firebase.js");
  const db = getRtdb();
  if (db) db.goOffline();
}
