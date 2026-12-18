import { sql } from "drizzle-orm";
import { boolean, index, integer, pgTable, primaryKey, real, text, uniqueIndex } from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    phone: text("phone"),
    avatarUrl: text("avatar_url"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
    updatedAt: text("updated_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [index("idx_users_email").on(table.email)],
);

export const roles = pgTable("roles", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
});

export const userRoles = pgTable(
  "user_roles",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: text("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.userId, table.roleId] })],
);

export const playerProfiles = pgTable("player_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  playerInitials: text("player_initials"),
  dateOfBirth: text("date_of_birth"),
  bloodGroup: text("blood_group"),
  instagram: text("instagram"),
  emergencyContactName: text("emergency_contact_name"),
  emergencyContactNumber: text("emergency_contact_number"),
  alternativeNumber: text("alternative_number"),
  playingStyle: text("playing_style"),
  jerseyNumber: text("jersey_number"),
  jerseyName: text("jersey_name"),
  sleeveType: text("sleeve_type"),
  tshirtSize: text("tshirt_size"),
  trackPantSize: text("track_pant_size"),
  profileEditUsed: boolean("profile_edit_used").notNull().default(false),
  profileCompletedAt: text("profile_completed_at"),
  updatedAt: text("updated_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
});

export const profileEditRequests = pgTable(
  "profile_edit_requests",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    message: text("message"),
    status: text("status").notNull().default("pending"),
    adminNote: text("admin_note"),
    requestedAt: text("requested_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
    resolvedAt: text("resolved_at"),
    resolvedBy: text("resolved_by").references(() => users.id, { onDelete: "set null" }),
  },
  (table) => [
    index("idx_profile_edit_requests_user").on(table.userId),
    index("idx_profile_edit_requests_status").on(table.status),
  ],
);

export const organizations = pgTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  logoUrl: text("logo_url"),
  createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
});

export const venues = pgTable(
  "venues",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    city: text("city").notNull(),
    address: text("address"),
    capacity: integer("capacity"),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [index("idx_venues_city").on(table.city)],
);

export const teams = pgTable(
  "teams",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").references(() => organizations.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    shortName: text("short_name").notNull(),
    slug: text("slug").notNull().unique(),
    city: text("city").notNull(),
    captainName: text("captain_name"),
    logoUrl: text("logo_url"),
    tournamentId: text("tournament_id").references(() => tournaments.id, { onDelete: "set null" }),
    maxPlayers: integer("max_players").notNull().default(16),
    wins: integer("wins").notNull().default(0),
    losses: integer("losses").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [index("idx_teams_city").on(table.city), index("idx_teams_tournament").on(table.tournamentId)],
);

export const players = pgTable(
  "players",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    role: text("role").notNull().default("batter"),
    battingStyle: text("batting_style"),
    bowlingStyle: text("bowling_style"),
    dateOfBirth: text("date_of_birth"),
    email: text("email"),
    phone: text("phone"),
    alternativeNumber: text("alternative_number"),
    bloodGroup: text("blood_group"),
    instagram: text("instagram"),
    jerseyNumber: text("jersey_number"),
    jerseyName: text("jersey_name"),
    sleeveType: text("sleeve_type"),
    tshirtSize: text("tshirt_size"),
    trackPantSize: text("track_pant_size"),
    emergencyContactName: text("emergency_contact_name"),
    emergencyContactNumber: text("emergency_contact_number"),
    mcaRegistered: boolean("mca_registered").notNull().default(false),
    photoUrl: text("photo_url"),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [
    index("idx_players_name").on(table.name),
    uniqueIndex("idx_players_user_unique")
      .on(table.userId)
      .where(sql`${table.userId} is not null`),
  ],
);

export const teamPlayers = pgTable(
  "team_players",
  {
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    joinedAt: text("joined_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
    leftAt: text("left_at"),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [primaryKey({ columns: [table.teamId, table.playerId] })],
);

export const teamJoinRequests = pgTable(
  "team_join_requests",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    playerId: text("player_id")
      .notNull()
      .references(() => players.id, { onDelete: "cascade" }),
    message: text("message"),
    status: text("status").notNull().default("pending"),
    adminNote: text("admin_note"),
    requestedAt: text("requested_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
    resolvedAt: text("resolved_at"),
    resolvedBy: text("resolved_by").references(() => users.id, { onDelete: "set null" }),
  },
  (table) => [
    index("idx_team_join_requests_team").on(table.teamId),
    index("idx_team_join_requests_user").on(table.userId),
    index("idx_team_join_requests_status").on(table.status),
    index("idx_team_join_requests_status_requested").on(table.status, table.requestedAt),
    uniqueIndex("idx_team_join_requests_pending_unique")
      .on(table.teamId, table.userId)
      .where(sql`${table.status} = 'pending'`),
  ],
);

export const teamBlackoutDates = pgTable(
  "team_blackout_dates",
  {
    id: text("id").primaryKey(),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    // null = applies to every tournament the team plays in
    tournamentId: text("tournament_id").references(() => tournaments.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    reason: text("reason"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [
    uniqueIndex("idx_team_blackout_dates_team_date_global_unique")
      .on(table.teamId, table.date)
      .where(sql`${table.tournamentId} is null`),
    uniqueIndex("idx_team_blackout_dates_team_tournament_date_unique")
      .on(table.teamId, table.tournamentId, table.date)
      .where(sql`${table.tournamentId} is not null`),
    index("idx_team_blackout_dates_tournament").on(table.tournamentId),
    index("idx_team_blackout_dates_date").on(table.date),
  ],
);

export const tournaments = pgTable(
  "tournaments",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id").references(() => organizations.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    sport: text("sport").notNull().default("cricket"),
    format: text("format").notNull().default("T20"),
    status: text("status").notNull().default("upcoming"),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    registrationOpen: text("registration_open"),
    registrationClose: text("registration_close"),
    venueId: text("venue_id").references(() => venues.id, { onDelete: "set null" }),
    description: text("description"),
    prizePool: text("prize_pool"),
    maxTeams: integer("max_teams"),
    tournamentType: text("tournament_type"),
    leagueId: text("league_id"),
    category: text("category").notNull().default("open"),
    imageUrl: text("image_url"),
    durationLabel: text("duration_label"),
    ballType: text("ball_type").notNull().default("Tennis Ball"),
    oversPerMatch: integer("overs_per_match").notNull().default(20),
    maxMatchesPerTeam: integer("max_matches_per_team").notNull().default(0),
    allowRepeatedOpponents: boolean("allow_repeated_opponents").notNull().default(false),
    matchDurationMinutes: integer("match_duration_minutes").notNull().default(90),
    slotGapMinutes: integer("slot_gap_minutes").notNull().default(30),
    minRestDays: integer("min_rest_days").notNull().default(0),
    groundName: text("ground_name"),
    createdBy: text("created_by"),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
    updatedAt: text("updated_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [
    index("idx_tournaments_status").on(table.status),
    index("idx_tournaments_start").on(table.startDate),
    index("idx_tournaments_league").on(table.leagueId),
    index("idx_tournaments_category").on(table.category),
  ],
);

export const tournamentFixtures = pgTable(
  "tournament_fixtures",
  {
    id: text("id").primaryKey(),
    tournamentId: text("tournament_id")
      .notNull()
      .references(() => tournaments.id, { onDelete: "cascade" }),
    homeTeamId: text("home_team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    awayTeamId: text("away_team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    roundLabel: text("round_label"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [index("idx_tournament_fixtures_tournament").on(table.tournamentId)],
);

export const groundBookings = pgTable(
  "ground_bookings",
  {
    id: text("id").primaryKey(),
    groundName: text("ground_name").notNull(),
    venueId: text("venue_id").references(() => venues.id, { onDelete: "set null" }),
    tournamentId: text("tournament_id").references(() => tournaments.id, { onDelete: "set null" }),
    date: text("date").notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    maxMatches: integer("max_matches"),
    type: text("type").notNull().default("available"),
    notes: text("notes"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [
    index("idx_ground_bookings_date").on(table.date),
    index("idx_ground_bookings_ground_date").on(table.groundName, table.date),
    index("idx_ground_bookings_tournament").on(table.tournamentId),
  ],
);

export const tournamentTeams = pgTable(
  "tournament_teams",
  {
    tournamentId: text("tournament_id")
      .notNull()
      .references(() => tournaments.id, { onDelete: "cascade" }),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("registered"),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [primaryKey({ columns: [table.tournamentId, table.teamId] })],
);

export const tournamentRegistrations = pgTable(
  "tournament_registrations",
  {
    id: text("id").primaryKey(),
    tournamentId: text("tournament_id")
      .notNull()
      .references(() => tournaments.id, { onDelete: "cascade" }),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    message: text("message"),
    status: text("status").notNull().default("pending"),
    adminNote: text("admin_note"),
    requestedAt: text("requested_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
    resolvedAt: text("resolved_at"),
    resolvedBy: text("resolved_by").references(() => users.id, { onDelete: "set null" }),
  },
  (table) => [
    uniqueIndex("idx_tournament_registrations_unique").on(table.tournamentId, table.teamId),
    index("idx_tournament_registrations_tournament").on(table.tournamentId),
    index("idx_tournament_registrations_user").on(table.userId),
    index("idx_tournament_registrations_status").on(table.status),
    index("idx_tournament_registrations_status_requested").on(table.status, table.requestedAt),
  ],
);

export const matches = pgTable(
  "matches",
  {
    id: text("id").primaryKey(),
    tournamentId: text("tournament_id").references(() => tournaments.id, { onDelete: "set null" }),
    homeTeamId: text("home_team_id").references(() => teams.id, { onDelete: "set null" }),
    awayTeamId: text("away_team_id").references(() => teams.id, { onDelete: "set null" }),
    venueId: text("venue_id").references(() => venues.id, { onDelete: "set null" }),
    matchNumber: text("match_number"),
    title: text("title"),
    entryType: text("entry_type").notNull().default("match"),
    description: text("description"),
    location: text("location"),
    format: text("format").notNull().default("T20"),
    status: text("status").notNull().default("upcoming"),
    scheduledAt: text("scheduled_at"),
    startedAt: text("started_at"),
    completedAt: text("completed_at"),
    tossWinnerTeamId: text("toss_winner_team_id"),
    tossDecision: text("toss_decision"),
    resultText: text("result_text"),
    winnerTeamId: text("winner_team_id"),
    youtubeLiveUrl: text("youtube_live_url"),
    scheduleRunId: text("schedule_run_id"),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [
    index("idx_matches_status").on(table.status),
    index("idx_matches_scheduled").on(table.scheduledAt),
    index("idx_matches_status_scheduled").on(table.status, table.scheduledAt),
    index("idx_matches_tournament_scheduled").on(table.tournamentId, table.scheduledAt),
    index("idx_matches_home_team").on(table.homeTeamId),
    index("idx_matches_away_team").on(table.awayTeamId),
  ],
);

export const pointsTable = pgTable(
  "points_table",
  {
    id: text("id").primaryKey(),
    tournamentId: text("tournament_id")
      .notNull()
      .references(() => tournaments.id, { onDelete: "cascade" }),
    teamId: text("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    played: integer("played").notNull().default(0),
    won: integer("won").notNull().default(0),
    lost: integer("lost").notNull().default(0),
    tied: integer("tied").notNull().default(0),
    noResult: integer("no_result").notNull().default(0),
    points: integer("points").notNull().default(0),
    nrr: real("nrr").notNull().default(0),
  },
  (table) => [
    index("idx_points_tournament").on(table.tournamentId),
    uniqueIndex("idx_points_table_tournament_team_unique").on(table.tournamentId, table.teamId),
    index("idx_points_table_standings").on(table.tournamentId, table.points, table.nrr),
  ],
);

export const news = pgTable(
  "news",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    category: text("category").notNull().default("News"),
    tournamentId: text("tournament_id").references(() => tournaments.id, { onDelete: "set null" }),
    excerpt: text("excerpt"),
    body: text("body"),
    imageUrl: text("image_url"),
    published: boolean("published").notNull().default(true),
    publishedAt: text("published_at"),
    authorId: text("author_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [
    index("idx_news_published").on(table.publishedAt),
    index("idx_news_published_flag").on(table.published),
    index("idx_news_tournament").on(table.tournamentId),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    message: text("message"),
    channel: text("channel").notNull().default("in_app"),
    status: text("status").notNull().default("pending"),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [
    index("idx_notifications_user_created").on(table.userId, table.createdAt),
    index("idx_notifications_status").on(table.status),
  ],
);

export const subscriptions = pgTable(
  "subscriptions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [uniqueIndex("idx_subscriptions_user_entity_unique").on(table.userId, table.entityType, table.entityId)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    details: text("details"),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [
    index("idx_audit_created").on(table.createdAt),
    index("idx_audit_entity_created").on(table.entityType, table.entityId, table.createdAt),
  ],
);

export const contactInquiries = pgTable(
  "contact_inquiries",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    subject: text("subject"),
    message: text("message").notNull(),
    status: text("status").notNull().default("new"),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
    updatedAt: text("updated_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [index("idx_contact_status").on(table.status), index("idx_contact_created").on(table.createdAt)],
);

export const tournamentFees = pgTable(
  "tournament_fees",
  {
    id: text("id").primaryKey(),
    tournamentId: text("tournament_id")
      .notNull()
      .references(() => tournaments.id, { onDelete: "cascade" }),
    teamId: text("team_id").references(() => teams.id, { onDelete: "set null" }),
    amount: real("amount").notNull().default(0),
    currency: text("currency").notNull().default("INR"),
    status: text("status").notNull().default("pending"),
    dueDate: text("due_date"),
    paidAt: text("paid_at"),
    notes: text("notes"),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
    updatedAt: text("updated_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [index("idx_fees_tournament").on(table.tournamentId), index("idx_fees_status").on(table.status)],
);

export const mediaImages = pgTable("media_images", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  category: text("category").notNull().default("general"),
  createdBy: text("created_by"),
  createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
});

export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
});

export const events = pgTable(
  "events",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    category: text("category").notNull().default("Event"),
    description: text("description"),
    startDate: text("start_date"),
    endDate: text("end_date"),
    city: text("city"),
    venue: text("venue"),
    imageUrl: text("image_url"),
    published: boolean("published").notNull().default(true),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [index("idx_events_start").on(table.startDate)],
);

export const leagues = pgTable(
  "leagues",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    fullName: text("full_name").notNull(),
    slug: text("slug").notNull().unique(),
    category: text("category").notNull(),
    logoUrl: text("logo_url"),
    description: text("description"),
    displayOrder: integer("display_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
    updatedAt: text("updated_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [index("idx_leagues_category").on(table.category), index("idx_leagues_order").on(table.displayOrder)],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id").notNull(),
    ipHash: text("ip_hash").notNull(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    sourceIds: text("source_ids"),
    createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
  },
  (table) => [
    index("idx_chat_messages_created").on(table.createdAt),
    index("idx_chat_messages_ip").on(table.ipHash, table.createdAt),
    index("idx_chat_messages_session").on(table.sessionId, table.createdAt),
  ],
);

export const realtimeSmoke = pgTable("realtime_smoke", {
  id: text("id").primaryKey(),
  message: text("message").notNull(),
  createdAt: text("created_at").notNull().default(sql`(CURRENT_TIMESTAMP::text)`),
});

export type League = typeof leagues.$inferSelect;

export type ContactInquiry = typeof contactInquiries.$inferSelect;
export type TournamentFee = typeof tournamentFees.$inferSelect;
export type MediaImage = typeof mediaImages.$inferSelect;
export type Event = typeof events.$inferSelect;

export type User = typeof users.$inferSelect;
export type PlayerProfile = typeof playerProfiles.$inferSelect;
export type ProfileEditRequest = typeof profileEditRequests.$inferSelect;
export type Tournament = typeof tournaments.$inferSelect;
export type Team = typeof teams.$inferSelect;
export type TeamBlackoutDate = typeof teamBlackoutDates.$inferSelect;
export type TeamJoinRequest = typeof teamJoinRequests.$inferSelect;
export type Player = typeof players.$inferSelect;
export type Venue = typeof venues.$inferSelect;
export type Match = typeof matches.$inferSelect;
export type NewsItem = typeof news.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
