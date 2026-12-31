import { z } from "zod";

export const roleKeys = ["super_admin", "tournament_admin", "team_manager", "player", "fan"] as const;

export const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(160),
  password: z.string().min(8).max(100),
  phone: z.string().max(30).optional(),
  role: z.enum(["player", "team_manager", "fan"]).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(160),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(4000),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const roleUpdateSchema = z.object({
  roles: z.array(z.enum(roleKeys)).min(1),
});

export const userStatusSchema = z.object({
  isActive: z.boolean(),
});

export const userPasswordSchema = z.object({
  password: z.string().min(8).max(100),
  currentPassword: z.string().min(1).max(100).optional(),
});

export const profileEditRequestStatusSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  adminNote: z.string().max(1000).optional(),
});

export const teamJoinRequestSchema = z.object({
  message: z.string().max(1000).optional(),
});

export const teamJoinRequestStatusSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  adminNote: z.string().max(1000).optional(),
});

const blackoutDateValueSchema = z.object({
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date")
    .refine((value) => !Number.isNaN(new Date(`${value}T00:00:00`).getTime()), "Choose a valid date"),
  reason: z.string().trim().max(200).optional(),
});

export const blackoutDateCreateSchema = blackoutDateValueSchema.extend({
  tournamentId: z.string().trim().min(1).nullish(),
});

export const blackoutDateBulkCreateSchema = z.object({
  tournamentId: z.string().trim().min(1).nullish(),
  dates: z.array(blackoutDateValueSchema).min(1, "Add at least one date").max(60),
});

export const tournamentRegisterSchema = z.object({
  teamId: z.string().optional(),
  message: z.string().max(1000).optional(),
});

export const tournamentJoinSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("captain"),
    teamName: z.string().trim().min(2, "Team name must be at least 2 characters").max(100),
    teamPhotoUrl: z.string().max(2000000).optional().nullable(),
    city: z.string().trim().max(80).optional(),
    message: z.string().max(1000).optional(),
  }),
  z.object({
    role: z.literal("player"),
    teamId: z.string().min(1, "Please select a team"),
    message: z.string().max(1000).optional(),
  }),
]);

export const tournamentRegistrationStatusSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  adminNote: z.string().max(1000).optional(),
});

export const chatRequestSchema = z.object({
  message: z.string().trim().min(2).max(600),
  sessionId: z.string().trim().min(8).max(100).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1200),
      }),
    )
    .max(6)
    .optional(),
});

const tournamentBase = z.object({
  organizationId: z.string().optional(),
  name: z.string().min(2).max(140),
  sport: z.string().min(2).max(40).default("cricket"),
  format: z.string().min(1).max(40).default("T20"),
  status: z.enum(["upcoming", "scheduled", "live", "completed", "archived"]).default("upcoming"),
  startDate: z.string().trim().max(40).optional(),
  endDate: z.string().trim().max(40).optional(),
  registrationOpen: z.string().max(40).optional(),
  registrationClose: z.string().max(40).optional(),
  venueId: z.string().optional(),
  description: z.string().max(2000).optional(),
  prizePool: z.string().max(80).optional(),
  maxTeams: z.number().int().positive().max(256).optional(),
  tournamentType: z.string().max(160).optional(),
  leagueId: z.string().nullish(),
  category: z.enum(["open", "corporate"]).default("open"),
  imageUrl: z.string().max(600000).nullish(),
  durationLabel: z.string().max(120).optional(),
  ballType: z.string().max(40).default("Tennis Ball"),
  oversPerMatch: z.number().int().min(1).max(200).default(20),
  maxMatchesPerTeam: z.number().int().min(0).max(100).default(0),
  allowRepeatedOpponents: z.boolean().default(false),
  matchDurationMinutes: z.number().int().min(15).max(600).default(90),
  slotGapMinutes: z.number().int().min(0).max(300).default(30),
  minRestDays: z.number().int().min(0).max(30).default(0),
  groundName: z.string().max(200).optional(),
});

export const tournamentCreateSchema = tournamentBase;
export const tournamentUpdateSchema = tournamentBase.partial();

const teamBase = z.object({
  organizationId: z.string().optional(),
  name: z.string().min(2).max(120),
  shortName: z.string().min(2).max(6),
  city: z.string().min(2).max(80),
  captainName: z.string().max(120).nullish(),
  logoUrl: z.string().max(600000).nullish(),
  tournamentId: z.string().nullish(),
  maxPlayers: z.number().int().min(1).max(100).default(16),
  wins: z.number().int().min(0).max(1000).default(0),
  losses: z.number().int().min(0).max(1000).default(0),
});

export const teamCreateSchema = teamBase;
export const teamUpdateSchema = z.object({
  organizationId: z.string().optional(),
  name: z.string().min(2).max(120).optional(),
  shortName: z.string().min(2).max(6).optional(),
  city: z.string().min(2).max(80).optional(),
  captainName: z.string().max(120).nullish(),
  logoUrl: z.string().max(600000).nullish(),
  tournamentId: z.string().nullish(),
  maxPlayers: z.number().int().min(1).max(100).optional(),
  wins: z.number().int().min(0).max(1000).optional(),
  losses: z.number().int().min(0).max(1000).optional(),
});

const playerBase = z.object({
  name: z.string().min(2).max(120),
  role: z.enum(["batter", "bowler", "all_rounder", "wicketkeeper"]).default("batter"),
  userId: z.string().optional(),
  teamId: z.string().optional(),
  battingStyle: z.string().max(40).optional(),
  bowlingStyle: z.string().max(40).optional(),
  dateOfBirth: z.string().max(20).optional(),
  email: z.string().email().max(160).optional(),
  phone: z.string().max(40).optional(),
  alternativeNumber: z.string().max(40).optional(),
  bloodGroup: z.string().max(10).optional(),
  instagram: z.string().max(80).optional(),
  jerseyNumber: z.string().max(10).optional(),
  jerseyName: z.string().max(40).optional(),
  sleeveType: z.string().max(40).optional(),
  tshirtSize: z.string().max(20).optional(),
  trackPantSize: z.string().max(20).optional(),
  emergencyContactName: z.string().max(120).optional(),
  emergencyContactNumber: z.string().max(40).optional(),
  mcaRegistered: z.boolean().default(false),
  photoUrl: z.string().max(600000).optional(),
});

export const playerCreateSchema = playerBase;
export const playerUpdateSchema = playerBase.partial();

const venueBase = z.object({
  name: z.string().min(2).max(120),
  city: z.string().min(2).max(80),
  address: z.string().max(300).optional(),
  capacity: z.number().int().positive().max(200000).optional(),
});

export const venueCreateSchema = venueBase;
export const venueUpdateSchema = venueBase.partial();

const youtubeLiveUrlSchema = z
  .string()
  .trim()
  .max(500)
  .url()
  .refine((value) => {
    try {
      const host = new URL(value).hostname.toLowerCase().replace(/^www\./, "");
      return ["youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host);
    } catch {
      return false;
    }
  }, { message: "Enter a valid YouTube URL" })
  .nullish();

const matchBase = z.object({
  tournamentId: z.string().nullish(),
  homeTeamId: z.string().nullish(),
  awayTeamId: z.string().nullish(),
  venueId: z.string().nullish(),
  matchNumber: z.string().max(40).nullish(),
  title: z.string().max(180).nullish(),
  entryType: z.enum(["match", "practice", "other"]).default("match"),
  description: z.string().max(4000).nullish(),
  location: z.string().max(200).nullish(),
  format: z.string().max(40).default("T20"),
  status: z.enum(["upcoming", "live", "completed", "postponed", "cancelled"]).default("upcoming"),
  scheduledAt: z.string().max(40).nullish(),
  startedAt: z.string().max(40).nullish(),
  completedAt: z.string().max(40).nullish(),
  tossWinnerTeamId: z.string().nullish(),
  tossDecision: z.enum(["bat", "bowl"]).optional(),
  resultText: z.string().max(300).nullish(),
  youtubeLiveUrl: youtubeLiveUrlSchema,
  allowScheduleOverride: z.boolean().optional(),
});

export const matchCreateSchema = matchBase;

export const matchImportRowSchema = z.object({
  rowNumber: z.number().int().min(1),
  tournamentId: z.string().max(60).nullish(),
  homeTeamId: z.string().max(60).nullish(),
  awayTeamId: z.string().max(60).nullish(),
  venueId: z.string().max(60).nullish(),
  matchNumber: z.string().max(40).nullish(),
  title: z.string().max(180).nullish(),
  entryType: z.enum(["match", "practice", "other"]).default("match"),
  description: z.string().max(4000).nullish(),
  location: z.string().max(200).nullish(),
  format: z.string().max(40).default("T20"),
  status: z.enum(["upcoming", "live", "completed", "postponed", "cancelled"]).default("upcoming"),
  scheduledAt: z.string().max(40).nullish(),
  youtubeLiveUrl: youtubeLiveUrlSchema,
});

export const matchImportSchema = z.object({
  rows: z.array(matchImportRowSchema).min(1).max(500),
});

export const matchUpdateSchema = z.object({
  tournamentId: z.string().nullish(),
  homeTeamId: z.string().nullish(),
  awayTeamId: z.string().nullish(),
  venueId: z.string().nullish(),
  matchNumber: z.string().max(40).nullish(),
  title: z.string().max(180).nullish(),
  entryType: z.enum(["match", "practice", "other"]).optional(),
  description: z.string().max(4000).nullish(),
  location: z.string().max(200).nullish(),
  format: z.string().max(40).optional(),
  status: z.enum(["upcoming", "live", "completed", "postponed", "cancelled"]).optional(),
  scheduledAt: z.string().max(40).nullish(),
  startedAt: z.string().max(40).nullish(),
  completedAt: z.string().max(40).nullish(),
  tossWinnerTeamId: z.string().nullish(),
  tossDecision: z.enum(["bat", "bowl"]).optional(),
  resultText: z.string().max(300).nullish(),
  youtubeLiveUrl: youtubeLiveUrlSchema,
  allowScheduleOverride: z.boolean().optional(),
});

const newsBase = z.object({
  title: z.string().min(4).max(180),
  category: z.string().min(2).max(60).default("News"),
  tournamentId: z.string().max(60).nullish(),
  excerpt: z.string().max(400).optional(),
  body: z.string().max(20000).optional(),
  imageUrl: z.string().max(600000).optional(),
  published: z.boolean().default(true),
  publishedAt: z.string().max(40).optional(),
});

export const newsCreateSchema = newsBase;
export const newsUpdateSchema = newsBase.partial();

export const contactCreateSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(160),
  phone: z.string().max(40).optional(),
  subject: z.string().max(160).optional(),
  message: z.string().min(5).max(5000),
});

export const contactStatusSchema = z.object({
  status: z.enum(["new", "read", "resolved"]),
});

export const feeCreateSchema = z.object({
  tournamentId: z.string().min(1),
  teamId: z.string().optional(),
  amount: z.number().min(0).max(100000000),
  currency: z.string().max(5).default("INR"),
  status: z.enum(["pending", "paid", "waived"]).default("pending"),
  dueDate: z.string().max(30).optional(),
  paidAt: z.string().max(30).optional(),
  notes: z.string().max(1000).optional(),
});

export const feeUpdateSchema = feeCreateSchema.partial();

export const eventCreateSchema = z.object({
  title: z.string().min(4).max(180),
  category: z.string().min(2).max(60).default("Event"),
  description: z.string().max(5000).optional(),
  startDate: z.string().max(30).optional(),
  endDate: z.string().max(30).optional(),
  city: z.string().max(80).optional(),
  venue: z.string().max(120).optional(),
  imageUrl: z.string().max(600000).optional(),
  published: z.boolean().default(true),
});

export const eventUpdateSchema = eventCreateSchema.partial();

const scheduleDatePattern = /^\d{4}-\d{2}-\d{2}$/;
const scheduleTimePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

const groundBookingBase = z.object({
  groundName: z.string().trim().min(2, "Enter a ground name").max(160),
  venueId: z.string().max(80).nullish(),
  tournamentId: z.string().max(80).nullish(),
  date: z.string().trim().regex(scheduleDatePattern, "Choose a valid date"),
  startTime: z.string().trim().regex(scheduleTimePattern, "Choose a valid start time"),
  endTime: z.string().trim().regex(scheduleTimePattern, "Choose a valid end time"),
  maxMatches: z.number().int().min(0).max(50).nullish(),
  type: z.enum(["available", "blocked"]).default("available"),
  notes: z.string().trim().max(500).nullish(),
});

export const groundBookingCreateSchema = groundBookingBase;
export const groundBookingUpdateSchema = groundBookingBase.partial();

export const fixtureInputSchema = z.object({
  homeTeamId: z.string().min(1),
  awayTeamId: z.string().min(1),
  homeTeamName: z.string().trim().max(120).optional(),
  awayTeamName: z.string().trim().max(120).optional(),
  roundLabel: z.string().trim().max(80).nullish(),
  roundOrder: z.number().int().min(0).max(10000).optional(),
  stage: z.enum(["league", "final"]).optional(),
});

export const fixturesSaveSchema = z.object({
  tournamentId: z.string().min(1),
  fixtures: z.array(fixtureInputSchema).max(500),
});

export const scheduleGenerateSchema = z.object({
  tournamentId: z.string().min(1),
  fixtures: z.array(fixtureInputSchema).max(500).optional(),
  bookingIds: z.array(z.string()).optional(),
  allowedWeekdays: z.array(z.number().int().min(0).max(6)).optional(),
});

export const scheduleCommitSchema = z.object({
  tournamentId: z.string().min(1),
  matches: z
    .array(
      z.object({
        homeTeamId: z.string().min(1).nullish(),
        awayTeamId: z.string().min(1).nullish(),
        scheduledAt: z.string().min(4).max(40),
        location: z.string().trim().min(1).max(200),
        venueId: z.string().max(80).nullish(),
        matchNumber: z.string().max(40).nullish(),
        roundLabel: z.string().max(80).nullish(),
        format: z.string().max(40).optional(),
        title: z.string().max(180).nullish(),
      }),
    )
    .min(1)
    .max(500),
});

export const mediaCreateSchema = z.object({
  name: z.string().min(1).max(120),
  url: z.string().min(1).max(1500000),
  category: z.string().min(1).max(40).default("general"),
});

export const footerSettingsSchema = z.object({
  email: z.string().email().max(160),
  phone: z.string().min(5).max(40),
  addressLine1: z.string().min(1).max(200),
  addressLine2: z.string().max(200).default(""),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
