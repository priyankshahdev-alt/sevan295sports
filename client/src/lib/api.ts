const CURRENT_PRODUCTION_API = "https://sevan295sports.vercel.app";
const configuredApi = import.meta.env.VITE_API_URL?.trim();
const isLegacyApi = Boolean(configuredApi && /digitalmrk990|workers\.dev/i.test(configuredApi));
const DEFAULT_API = import.meta.env.PROD ? CURRENT_PRODUCTION_API : "http://localhost:8790";

export const API_BASE = (configuredApi && !isLegacyApi ? configuredApi : DEFAULT_API).replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
};

const API_RECHECK_MS = 30_000;
let apiReachableUntil = 0;
let apiProbe: Promise<boolean> | null = null;

async function ensureApiReachable(): Promise<boolean> {
  if (Date.now() < apiReachableUntil) return true;
  if (!apiProbe) {
    apiProbe = (async () => {
      try {
        const response = await fetch(`${API_BASE}/api/health`, { cache: "no-store" });
        if (!response.ok) return false;
        apiReachableUntil = Date.now() + API_RECHECK_MS;
        return true;
      } catch {
        apiReachableUntil = 0;
        return false;
      } finally {
        apiProbe = null;
      }
    })();
  }
  return apiProbe;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const isHealthCheck = path === "/api/health";
  if (!isHealthCheck && !(await ensureApiReachable())) {
    throw new ApiError("Service temporarily unavailable.", 0);
  }

  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });
    if (isHealthCheck) apiReachableUntil = Date.now() + API_RECHECK_MS;
  } catch {
    apiReachableUntil = 0;
    throw new ApiError("Unable to complete request right now.", 0);
  }

  type ErrorBody = { message?: string; issues?: { message?: string }[] } | string;
  let payload: { success?: boolean; data?: T; error?: ErrorBody } | null = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.success === false) {
    const error = payload?.error;
    const issueMessage = typeof error === "object" ? error?.issues?.[0]?.message : undefined;
    const directMessage = typeof error === "string" ? error : error?.message;
    const fallbackMessage =
      response.status === 400
        ? "Please check the details you entered and try again."
        : `Request failed (${response.status})`;
    throw new ApiError(directMessage || issueMessage || fallbackMessage, response.status);
  }

  return payload?.data as T;
}

export type GatewayRole = { key: string; name: string };

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  roles: string[];
};

export type LoginResult = { token: string; user: AuthUser };

export type MePayload = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  createdAt: string;
  roles: GatewayRole[];
};

export type RegisterInput = {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role?: "player" | "team_manager" | "fan";
};

/** Tournament states that are still open for registration. */
export const OPEN_TOURNAMENT_STATUSES = ["active", "live", "upcoming", "scheduled"] as const;

export function isOpenTournamentStatus(status?: string | null): boolean {
  return Boolean(status && (OPEN_TOURNAMENT_STATUSES as readonly string[]).includes(status.toLowerCase()));
}

export type Tournament = {
  id: string;
  organizationId: string | null;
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
  venueName: string | null;
  venueCity: string | null;
  description: string | null;
  prizePool: string | null;
  maxTeams: number | null;
  tournamentType: string | null;
  leagueId?: string | null;
  category: "open" | "corporate";
  imageUrl: string | null;
  leagueName?: string | null;
  leagueCode?: string | null;
  leagueCategory?: "corporate" | "open" | null;
  durationLabel: string | null;
  ballType: string;
  oversPerMatch: number;
  maxMatchesPerTeam: number;
  allowRepeatedOpponents: boolean;
  matchDurationMinutes: number;
  slotGapMinutes: number;
  minRestDays: number;
  groundName: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type League = {
  id: string;
  code: string;
  name: string;
  fullName: string;
  slug: string;
  category: "corporate" | "open";
  logoUrl: string | null;
  description: string | null;
  displayOrder: number;
  isActive: boolean;
};

export type TournamentTeam = {
  id: string;
  name: string;
  shortName: string;
  city: string;
  logoUrl: string | null;
  captainName?: string | null;
};

export type TournamentDetail = Tournament & {
  teams: TournamentTeam[];
};

export type MyTournament = Tournament & {
  teamId: string;
  teamName: string;
  registrationStatus: string;
};

export type TournamentRegistration = {
  id: string;
  tournamentId: string;
  tournamentName: string;
  tournamentSlug: string;
  teamId: string;
  teamName: string;
  userId: string;
  userName: string;
  userEmail: string;
  message: string | null;
  status: string;
  adminNote: string | null;
  requestedAt: string;
  resolvedAt: string | null;
};
export type MatchSummary = {
  id: string;
  tournamentId: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeTeamName: string | null;
  homeTeamShort: string | null;
  awayTeamName: string | null;
  awayTeamShort: string | null;
  venueId: string | null;
  venueName: string | null;
  venueCity: string | null;
  matchNumber: string | null;
  title: string | null;
  entryType: string;
  description: string | null;
  location: string | null;
  format: string;
  status: string;
  scheduledAt: string | null;
  resultText: string | null;
  winnerTeamId?: string | null;
  youtubeLiveUrl?: string | null;
  scheduleRunId?: string | null;
  txid?: string | null;
};

export type Team = {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  city: string;
  captainName: string | null;
  logoUrl: string | null;
  tournamentId: string | null;
  tournamentName?: string | null;
  maxPlayers: number;
  wins: number;
  losses: number;
  organizationName?: string | null;
};

export type BlackoutDate = {
  id: string;
  teamId: string;
  teamName?: string | null;
  tournamentId?: string | null;
  tournamentName?: string | null;
  date: string;
  reason: string | null;
  createdAt: string;
};

export type Player = {
  id: string;
  name: string;
  role: string;
  battingStyle: string | null;
  bowlingStyle: string | null;
  userId: string | null;
  dateOfBirth?: string | null;
  email?: string | null;
  phone?: string | null;
  alternativeNumber?: string | null;
  bloodGroup?: string | null;
  instagram?: string | null;
  jerseyNumber?: string | null;
  jerseyName?: string | null;
  sleeveType?: string | null;
  tshirtSize?: string | null;
  trackPantSize?: string | null;
  emergencyContactName?: string | null;
  emergencyContactNumber?: string | null;
  mcaRegistered?: boolean;
  photoUrl?: string | null;
  avatarUrl?: string | null;
  teamId?: string | null;
  teamName?: string | null;
  tournamentId?: string | null;
  tournamentName?: string | null;
};

export type PlayerInput = {
  name: string;
  role: string;
  teamId?: string;
  battingStyle?: string;
  bowlingStyle?: string;
  dateOfBirth?: string;
  email?: string;
  phone?: string;
  alternativeNumber?: string;
  bloodGroup?: string;
  instagram?: string;
  jerseyNumber?: string;
  jerseyName?: string;
  sleeveType?: string;
  tshirtSize?: string;
  trackPantSize?: string;
  emergencyContactName?: string;
  emergencyContactNumber?: string;
  mcaRegistered?: boolean;
  photoUrl?: string;
};

export type TeamJoinRequest = {
  id: string;
  teamId: string;
  teamName?: string;
  userId?: string;
  playerId?: string;
  playerName?: string;
  playerEmail?: string | null;
  userEmail?: string | null;
  status: string;
  message: string | null;
  adminNote?: string | null;
  requestedAt: string;
};
export type TeamInput = {
  name: string;
  shortName: string;
  city: string;
  captainName?: string | null;
  logoUrl?: string | null;
  tournamentId?: string | null;
  maxPlayers?: number;
  wins?: number;
  losses?: number;
};

export type MatchInput = {
  tournamentId?: string | null;
  homeTeamId?: string | null;
  awayTeamId?: string | null;
  venueId?: string | null;
  matchNumber?: string | null;
  title?: string | null;
  entryType?: string;
  description?: string | null;
  location?: string | null;
  format?: string;
  status?: string;
  scheduledAt?: string | null;
  resultText?: string | null;
  youtubeLiveUrl?: string | null;
  allowScheduleOverride?: boolean;
};

export type MatchImportRow = MatchInput & { rowNumber: number };

export type MatchImportResult = {
  created: number;
  skipped: { rowNumber: number; message: string }[];
  results: { rowNumber: number; status: "created" | "skipped"; id?: string; message?: string }[];
  matches: MatchSummary[];
};

export type GroundBooking = {
  id: string;
  groundName: string;
  venueId: string | null;
  venueName?: string | null;
  tournamentId: string | null;
  tournamentName?: string | null;
  date: string;
  startTime: string;
  endTime: string;
  maxMatches: number | null;
  type: "available" | "blocked" | string;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
};

export type GroundBookingInput = {
  groundName: string;
  venueId?: string | null;
  tournamentId?: string | null;
  date: string;
  startTime: string;
  endTime: string;
  maxMatches?: number | null;
  type?: "available" | "blocked";
  notes?: string | null;
};

export type ScheduleFixture = {
  id?: string;
  tournamentId?: string;
  homeTeamId: string;
  awayTeamId: string;
  homeTeamName?: string;
  awayTeamName?: string;
  roundLabel?: string | null;
  sortOrder?: number;
};

export type ScheduleFixtureInput = {
  homeTeamId: string;
  awayTeamId: string;
  homeTeamName?: string;
  awayTeamName?: string;
  roundLabel?: string | null;
  roundOrder?: number;
  stage?: "league" | "final";
};

export type SchedulePreviewResult = {
  scheduled: {
    homeTeamId: string;
    awayTeamId: string;
    homeTeamName: string;
    awayTeamName: string;
    roundLabel: string | null;
    scheduledAt: string;
    date: string;
    time: string;
    endTime: string;
    location: string;
    venueId: string | null;
    matchNumber: string;
    format: string;
  }[];
  unplaced: {
    homeTeamId: string;
    awayTeamId: string;
    homeTeamName: string;
    awayTeamName: string;
    roundLabel: string | null;
    reason: string;
  }[];
  stats: {
    fixtures: number;
    scheduled: number;
    slots: number;
    bookings: number;
    matchDurationMinutes: number;
    slotGapMinutes: number;
    groundless?: boolean;
  };
  rules: {
    matchDurationMinutes: number;
    slotGapMinutes: number;
    minRestDays: number;
    maxMatchesPerTeam: number;
    allowRepeatedOpponents: boolean;
  };
};

export type HelpChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type HelpChatLink = {
  label: string;
  href: string;
};

export type HelpChatResult = {
  answer: string;
  links: HelpChatLink[];
  aiEnabled: boolean;
  sources: string[];
};

export type Venue = {
  id: string;
  name: string;
  city: string;
  address: string | null;
  capacity: number | null;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  roles: GatewayRole[];
};

export type DigitalIdVerification = {
  valid: boolean;
  memberId: string;
  name: string;
  avatarUrl: string | null;
  roles: GatewayRole[];
  playerInitials: string | null;
  playingStyle: string | null;
  jerseyNumber: string | null;
  isPlayer: boolean;
  joinedAt: string;
};

export type AuditLog = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
  userId: string | null;
  userName: string | null;
};

export type NewsItem = {
  id: string;
  title: string;
  slug: string;
  category: string;
  tournamentId: string | null;
  excerpt: string | null;
  body: string | null;
  imageUrl: string | null;
  published: boolean;
  publishedAt: string | null;
};

export type ContactInquiry = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type TournamentFee = {
  id: string;
  tournamentId: string;
  teamId: string | null;
  amount: number;
  currency: string;
  status: string;
  dueDate: string | null;
  paidAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EventItem = {
  id: string;
  title: string;
  slug: string;
  category: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  city: string | null;
  venue: string | null;
  imageUrl: string | null;
  published: boolean;
  createdAt: string;
};

export type MediaImage = {
  id: string;
  name: string;
  url: string;
  category: string;
  createdBy: string | null;
  createdAt: string;
};

export type FooterSettings = {
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
};

export type AdminStats = {
  players: number;
  teams: number;
  matches: number;
  tournaments: number;
  inquiries: number;
};

export type ContactInput = {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
};

export type ContactSubmitResult = {
  id: string;
  status: string;
  createdAt: string;
  emailSent?: boolean;
  notifySent?: boolean;
};

export type FeeInput = {
  tournamentId: string;
  teamId?: string;
  amount: number;
  currency?: string;
  status: string;
  dueDate?: string;
  paidAt?: string;
  notes?: string;
};

export type EventInput = {
  title: string;
  category: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  city?: string;
  venue?: string;
  imageUrl?: string;
  published: boolean;
};

export type MediaInput = {
  name: string;
  url: string;
  category: string;
};

export type ProfileUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  createdAt: string;
};

export type PlayerProfile = {
  userId: string;
  playerInitials: string | null;
  dateOfBirth: string | null;
  bloodGroup: string | null;
  instagram: string | null;
  emergencyContactName: string | null;
  emergencyContactNumber: string | null;
  alternativeNumber: string | null;
  playingStyle: string | null;
  jerseyNumber: string | null;
  jerseyName: string | null;
  sleeveType: string | null;
  tshirtSize: string | null;
  trackPantSize: string | null;
  profileEditUsed: boolean;
  profileCompletedAt: string | null;
  updatedAt: string;
};

export type ProfileStatus = {
  isPlayer: boolean;
  completed: boolean;
  canEdit: boolean;
  editUsed: boolean;
  completedAt: string | null;
  missingFields: { key: string; label: string }[];
};

export type ProfileEditRequest = {
  id: string;
  userId: string;
  name?: string;
  email?: string;
  message: string | null;
  status: string;
  adminNote: string | null;
  requestedAt: string;
  resolvedAt: string | null;
  resolvedBy?: string | null;
};

export type ProfileResponse = {
  user: ProfileUser;
  profile: PlayerProfile | null;
  status: ProfileStatus;
  request: ProfileEditRequest | null;
};

export type ProfileInput = {
  name?: string;
  email?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  playerInitials?: string | null;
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

export type Standing = {
  id: string;
  tournamentId: string;
  teamId: string;
  teamName: string;
  teamShort: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  nrr: number;
};

export type TournamentInput = {
  name: string;
  startDate: string;
  endDate: string;
  format: string;
  status: string;
  venueId?: string;
  prizePool?: string;
  maxTeams?: number;
  description?: string;
  tournamentType?: string;
  leagueId?: string | null;
  category?: "open" | "corporate";
  imageUrl?: string | null;
  durationLabel?: string;
  ballType?: string;
  oversPerMatch?: number;
  maxMatchesPerTeam?: number;
  allowRepeatedOpponents?: boolean;
  matchDurationMinutes?: number;
  slotGapMinutes?: number;
  minRestDays?: number;
  groundName?: string;
};

function queryString(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const value = search.toString();
  return value ? `?${value}` : "";
}

export const api = {
  health: () => request<{ status: string; service: string; environment: string; time: string }>("/api/health"),

  login: (email: string, password: string) =>
    request<LoginResult>("/api/auth/login", { method: "POST", body: { email, password } }),

  register: (input: RegisterInput) =>
    request<LoginResult>("/api/auth/register", { method: "POST", body: input }),

  me: (token: string) => request<MePayload>("/api/auth/me", { token }),

  forgotPassword: (email: string) =>
    request<{ message: string }>("/api/auth/forgot-password", { method: "POST", body: { email } }),

  resetPassword: (token: string, password: string) =>
    request<{ message: string }>("/api/auth/reset-password", { method: "POST", body: { token, password } }),

  chat: (input: { message: string; sessionId: string; history?: HelpChatMessage[] }) =>
    request<HelpChatResult>("/api/chat", { method: "POST", body: input }),

  profile: (token: string) => request<ProfileResponse>("/api/profile", { token }),

  verifyDigitalId: (userId: string) =>
    request<DigitalIdVerification>(`/api/verify/${encodeURIComponent(userId)}`),

  updateProfile: (token: string, input: ProfileInput) =>
    request<ProfileResponse>("/api/profile", { method: "PATCH", body: input, token }),

  requestProfileEdit: (token: string, message?: string) =>
    request<ProfileEditRequest>("/api/profile/edit-request", {
      method: "POST",
      body: { message },
      token,
    }),

  leagues: (category?: "corporate" | "open") =>
    request<League[]>(`/api/leagues${queryString({ category })}`),

  league: (slug: string) => request<League>(`/api/leagues/${slug}`),

  tournaments: (status?: string) =>
    request<Tournament[]>(`/api/tournaments${queryString({ status })}`),

  leagueTournaments: (leagueId: string) =>
    request<Tournament[]>(`/api/tournaments${queryString({ leagueId })}`),

  categoryTournaments: (leagueCategory: "corporate" | "open") =>
    request<Tournament[]>(`/api/tournaments${queryString({ leagueCategory })}`),

  tournament: (idOrSlug: string) => request<TournamentDetail>(`/api/tournaments/${idOrSlug}`),

  myTournaments: (token: string) => request<MyTournament[]>("/api/tournaments/mine", { token }),

  myTournamentRegistration: (token: string, idOrSlug: string) =>
    request<TournamentRegistration | null>(`/api/tournaments/${idOrSlug}/registration`, { token }),

  registerForTournament: (token: string, idOrSlug: string, input: { teamId?: string; message?: string } = {}) =>
    request<{ id: string; status: string }>(`/api/tournaments/${idOrSlug}/register`, { method: "POST", body: input, token }),

  joinTournament: (
    token: string,
    idOrSlug: string,
    input:
      | { role: "captain"; teamName: string; teamPhotoUrl?: string | null; city?: string; message?: string }
      | { role: "player"; teamId: string; message?: string },
  ) =>
    request<{ role: "captain" | "player"; team: Team; tournamentId: string }>(`/api/tournaments/${idOrSlug}/join`, {
      method: "POST",
      body: input,
      token,
    }),

  tournamentRegistrations: (token: string, status?: string) =>
    request<TournamentRegistration[]>(`/api/tournaments/registrations${queryString({ status })}`, { token }),

  resolveTournamentRegistration: (
    token: string,
    tournamentId: string,
    requestId: string,
    input: { status: "approved" | "rejected"; adminNote?: string },
  ) =>
    request<TournamentRegistration>(`/api/tournaments/${tournamentId}/registrations/${requestId}`, {
      method: "PATCH",
      body: input,
      token,
    }),
  matches: (params: { status?: string; tournamentId?: string } = {}) =>
    request<MatchSummary[]>(`/api/matches${queryString(params)}`),

  match: (id: string) => request<MatchSummary>(`/api/matches/${id}`),

  teams: () => request<Team[]>("/api/teams"),

  allBlackoutDates: (token: string) =>
    request<BlackoutDate[]>("/api/teams/blackout-dates", { token }),

  teamBlackoutDates: (token: string, teamId: string) =>
    request<BlackoutDate[]>(`/api/teams/${teamId}/blackout-dates`, { token }),

  addBlackoutDate: (
    token: string,
    teamId: string,
    input: { date: string; reason?: string; tournamentId?: string | null },
  ) => request<BlackoutDate>(`/api/teams/${teamId}/blackout-dates`, { method: "POST", body: input, token }),

  addBlackoutDates: (
    token: string,
    teamId: string,
    input: {
      tournamentId?: string | null;
      dates: { date: string; reason?: string }[];
    },
  ) =>
    request<{ created: BlackoutDate[]; skipped: { date: string; message: string }[] }>(
      `/api/teams/${teamId}/blackout-dates/bulk`,
      { method: "POST", body: input, token },
    ),

  deleteBlackoutDate: (token: string, teamId: string, id: string) =>
    request<{ id: string }>(`/api/teams/${teamId}/blackout-dates/${id}`, { method: "DELETE", token }),

  players: () => request<Player[]>("/api/players"),

  player: (id: string) => request<Player>(`/api/players/${id}`),

  createPlayer: (token: string, input: PlayerInput) =>
    request<Player>("/api/players", { method: "POST", body: input, token }),

  updatePlayer: (token: string, id: string, input: Partial<PlayerInput>) =>
    request<Player>(`/api/players/${id}`, { method: "PATCH", body: input, token }),

  deletePlayer: (token: string, id: string) =>
    request<{ id: string }>(`/api/players/${id}`, { method: "DELETE", token }),

  createTeam: (token: string, input: TeamInput) =>
    request<Team>("/api/teams", { method: "POST", body: input, token }),

  updateTeam: (token: string, id: string, input: Partial<TeamInput>) =>
    request<Team>(`/api/teams/${id}`, { method: "PATCH", body: input, token }),

  joinTeam: (token: string, teamId: string, message?: string) =>
    request<{ id: string; status: string }>(`/api/teams/${teamId}/join-request`, {
      method: "POST",
      body: { message },
      token,
    }),

  myTeamJoinRequests: (token: string) =>
    request<TeamJoinRequest[]>("/api/teams/join-requests/mine", { token }),

  teamJoinRequests: (token: string) =>
    request<TeamJoinRequest[]>("/api/teams/join-requests", { token }),

  resolveTeamJoinRequest: (token: string, id: string, status: "approved" | "rejected", adminNote?: string) =>
    request<TeamJoinRequest>(`/api/teams/join-requests/${id}`, {
      method: "PATCH",
      body: { status, adminNote },
      token,
    }),
  deleteTeam: (token: string, id: string) =>
    request<{ id: string }>(`/api/teams/${id}`, { method: "DELETE", token }),

  createMatch: (token: string, input: MatchInput) =>
    request<MatchSummary>("/api/matches", { method: "POST", body: input, token }),

  updateMatch: (token: string, id: string, input: Partial<MatchInput>) =>
    request<MatchSummary>(`/api/matches/${id}`, { method: "PATCH", body: input, token }),

  deleteMatch: (token: string, id: string) =>
    request<{ id: string }>(`/api/matches/${id}`, { method: "DELETE", token }),

  importMatches: (token: string, rows: MatchImportRow[]) =>
    request<MatchImportResult>("/api/matches/import", { method: "POST", body: { rows }, token }),

  venues: () => request<Venue[]>("/api/venues"),

  news: () => request<NewsItem[]>("/api/news"),

  adminNews: (token: string) => request<NewsItem[]>("/api/news/admin", { token }),

  newsBySlug: (slug: string) => request<NewsItem>(`/api/news/${slug}`),

  events: () => request<EventItem[]>("/api/events"),

  adminEvents: (token: string) => request<EventItem[]>("/api/events/admin", { token }),

  eventBySlug: (slug: string) => request<EventItem>(`/api/events/${slug}`),

  createEvent: (token: string, input: EventInput) =>
    request<EventItem>("/api/events", { method: "POST", body: input, token }),

  updateEvent: (token: string, id: string, input: Partial<EventInput>) =>
    request<EventItem>(`/api/events/${id}`, { method: "PATCH", body: input, token }),

  deleteEvent: (token: string, id: string) =>
    request<{ id: string }>(`/api/events/${id}`, { method: "DELETE", token }),

  createNews: (
    token: string,
    input: {
      title: string;
      category: string;
      tournamentId?: string | null;
      excerpt?: string;
      body?: string;
      imageUrl?: string;
      published?: boolean;
      publishedAt?: string;
    },
  ) => request<NewsItem>("/api/news", { method: "POST", body: input, token }),

  updateNews: (
    token: string,
    id: string,
    input: {
      title?: string;
      category?: string;
      tournamentId?: string | null;
      excerpt?: string;
      body?: string;
      imageUrl?: string;
      published?: boolean;
      publishedAt?: string;
    },
  ) => request<NewsItem>(`/api/news/${id}`, { method: "PATCH", body: input, token }),

  deleteNews: (token: string, id: string) =>
    request<{ id: string }>(`/api/news/${id}`, { method: "DELETE", token }),

  media: () => request<MediaImage[]>("/api/media"),

  createMedia: (token: string, input: MediaInput) =>
    request<MediaImage>("/api/media", { method: "POST", body: input, token }),

  deleteMedia: (token: string, id: string) =>
    request<{ id: string }>(`/api/media/${id}`, { method: "DELETE", token }),

  footerSettings: () => request<FooterSettings>("/api/settings/footer"),

  updateFooterSettings: (token: string, input: FooterSettings) =>
    request<FooterSettings>("/api/settings/footer", { method: "PUT", body: input, token }),

  fees: (token: string, params: { tournamentId?: string; status?: string } = {}) =>
    request<TournamentFee[]>(`/api/fees${queryString(params)}`, { token }),

  createFee: (token: string, input: FeeInput) =>
    request<TournamentFee>("/api/fees", { method: "POST", body: input, token }),

  updateFee: (token: string, id: string, input: Partial<FeeInput>) =>
    request<TournamentFee>(`/api/fees/${id}`, { method: "PATCH", body: input, token }),

  deleteFee: (token: string, id: string) =>
    request<{ id: string }>(`/api/fees/${id}`, { method: "DELETE", token }),

  contactInquiries: (token: string, params: { status?: string; q?: string } = {}) =>
    request<ContactInquiry[]>(`/api/contact${queryString(params)}`, { token }),

  updateInquiryStatus: (token: string, id: string, status: string) =>
    request<ContactInquiry>(`/api/contact/${id}`, { method: "PATCH", body: { status }, token }),

  submitContact: (input: ContactInput) =>
    request<ContactSubmitResult>("/api/contact", { method: "POST", body: input }),

  adminStats: (token: string) => request<AdminStats>("/api/admin/stats", { token }),

  roles: () => request<GatewayRole[]>("/api/auth/roles"),

  updateUserRoles: (token: string, id: string, roles: string[]) =>
    request<{ userId: string; roles: GatewayRole[] }>(`/api/users/${id}/roles`, {
      method: "PATCH",
      body: { roles },
      token,
    }),

  updateUserStatus: (token: string, id: string, isActive: boolean) =>
    request<{ id: string; isActive: boolean }>(`/api/users/${id}/status`, {
      method: "PATCH",
      body: { isActive },
      token,
    }),

  resetUserPassword: (token: string, id: string, password: string, currentPassword?: string) =>
    request<{ id: string }>(`/api/users/${id}/password`, {
      method: "PATCH",
      body: { password, ...(currentPassword ? { currentPassword } : {}) },
      token,
    }),

  standings: (tournamentId: string) =>
    request<Standing[]>(`/api/standings${queryString({ tournamentId })}`),

  users: (token: string) => request<AdminUser[]>("/api/users", { token }),

  profileEditRequests: (token: string) =>
    request<ProfileEditRequest[]>("/api/users/profile-edit-requests", { token }),

  resolveProfileEditRequest: (token: string, id: string, status: "approved" | "rejected", adminNote?: string) =>
    request<ProfileEditRequest>(`/api/users/profile-edit-requests/${id}`, {
      method: "PATCH",
      body: { status, adminNote },
      token,
    }),

  auditLogs: (token: string, limit = 12) =>
    request<AuditLog[]>(`/api/audit-logs${queryString({ limit: String(limit) })}`, { token }),

  createTournament: (token: string, input: TournamentInput) =>
    request<Tournament>("/api/tournaments", { method: "POST", body: input, token }),

  updateTournament: (token: string, id: string, input: Partial<TournamentInput>) =>
    request<Tournament>(`/api/tournaments/${id}`, { method: "PATCH", body: input, token }),

  deleteTournament: (token: string, id: string) =>
    request<{ id: string }>(`/api/tournaments/${id}`, { method: "DELETE", token }),

  groundBookings: (token: string) =>
    request<GroundBooking[]>("/api/scheduling/bookings", { token }),

  createGroundBooking: (token: string, input: GroundBookingInput) =>
    request<GroundBooking>("/api/scheduling/bookings", { method: "POST", body: input, token }),

  updateGroundBooking: (token: string, id: string, input: Partial<GroundBookingInput>) =>
    request<GroundBooking>(`/api/scheduling/bookings/${id}`, { method: "PATCH", body: input, token }),

  deleteGroundBooking: (token: string, id: string) =>
    request<{ id: string }>(`/api/scheduling/bookings/${id}`, { method: "DELETE", token }),

  scheduleFixtures: (token: string, tournamentId: string) =>
    request<ScheduleFixture[]>(`/api/scheduling/fixtures${queryString({ tournamentId })}`, { token }),

  saveScheduleFixtures: (token: string, tournamentId: string, fixtures: ScheduleFixtureInput[]) =>
    request<ScheduleFixture[]>("/api/scheduling/fixtures", {
      method: "PUT",
      body: { tournamentId, fixtures },
      token,
    }),

  generateSchedule: (
    token: string,
    input: {
      tournamentId: string;
      fixtures?: ScheduleFixtureInput[];
      bookingIds?: string[];
      allowedWeekdays?: number[];
    },
  ) =>
    request<SchedulePreviewResult>("/api/scheduling/generate", {
      method: "POST",
      body: input,
      token,
    }),

  commitSchedule: (
    token: string,
    input: {
      tournamentId: string;
      matches: {
        homeTeamId: string | null;
        awayTeamId: string | null;
        scheduledAt: string;
        location: string;
        venueId?: string | null;
        matchNumber?: string | null;
        roundLabel?: string | null;
        format?: string;
        title?: string | null;
      }[];
    },
  ) =>
    request<{ runId: string; created: number; matchIds: string[] }>("/api/scheduling/commit", {
      method: "POST",
      body: input,
      token,
    }),

  deleteScheduleRun: (token: string, runId: string) =>
    request<{ deleted: number }>(`/api/scheduling/runs/${runId}`, { method: "DELETE", token }),
};
