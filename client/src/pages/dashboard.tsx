import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  CalendarOff,
  LogOut,
  MapPin,
  Radio,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";

import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { TeamCrest } from "@/components/home/team-crest";
import { PageHero } from "@/components/layout/page-hero";
import { JoinTournamentModal } from "@/components/shared/join-tournament-modal";
import { TournamentCard } from "@/components/shared/tournament-card";
import { StatusBadge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { SkeletonBlock } from "@/components/ui/states";
import {
  api,
  type BlackoutDate,
  type MatchSummary,
  type MyTournament,
  type Player,
  type Team as ApiTeam,
  type Tournament as ApiTournament,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, profileCompletion, roleLabel } from "@/lib/format";
import { toTournamentCard } from "@/lib/mappers";

export function DashboardPage() {
  const { user, logout, token } = useAuth();
  const [tournaments, setTournaments] = useState<ApiTournament[]>([]);
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [teams, setTeams] = useState<ApiTeam[]>([]);
  const [blackoutDates, setBlackoutDates] = useState<BlackoutDate[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [myTournaments, setMyTournaments] = useState<MyTournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinNotice, setJoinNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const myTournamentRequest = token ? api.myTournaments(token).catch(() => []) : Promise.resolve([]);

    Promise.all([api.tournaments(), api.matches(), api.teams(), api.players(), myTournamentRequest])
      .then(([nextTournaments, nextMatches, nextTeams, nextPlayers, nextMyTournaments]) => {
        if (!active) return;
        setTournaments(nextTournaments);
        setMatches(nextMatches);
        setTeams(nextTeams);
        setPlayers(nextPlayers);
        setMyTournaments(nextMyTournaments);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load your dashboard.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey, token]);

  useEffect(() => {
    let active = true;
    if (!token || !user) {
      setBlackoutDates([]);
      return;
    }

    const captainTeams = teams.filter(
      (team) => team.captainName && team.captainName.trim().toLowerCase() === user.name.trim().toLowerCase(),
    );
    if (captainTeams.length === 0) {
      setBlackoutDates([]);
      return;
    }

    Promise.all(captainTeams.map((team) => api.teamBlackoutDates(token, team.id).catch(() => [] as BlackoutDate[])))
      .then((groups) => {
        if (active) setBlackoutDates(groups.flat());
      })
      .catch(() => {
        if (active) setBlackoutDates([]);
      });

    return () => {
      active = false;
    };
  }, [teams, token, user]);

  if (!user) return null;

  const activeTournaments = tournaments.filter(
    (item) => item.status === "upcoming" || item.status === "scheduled" || item.status === "live",
  );
  const myTournamentCards = myTournaments.map((tournament, index) => toTournamentCard(tournament, index));
  const upcoming = matches.filter((item) => item.status === "upcoming");
  const live = matches.filter((item) => item.status === "live");
  const myPlayer = players.find((player) => player.email?.toLowerCase() === user.email.toLowerCase());
  const myTeams = teams.filter(
    (team) =>
      (team.captainName && team.captainName.toLowerCase() === user.name.toLowerCase()) ||
      team.id === myPlayer?.teamId,
  );
  const myTeam = myTeams.find((team) => team.id === myPlayer?.teamId) ?? myTeams[0] ?? null;
  const captainTeams = teams.filter(
    (team) => team.captainName && team.captainName.trim().toLowerCase() === user.name.trim().toLowerCase(),
  );
  const myBlackoutDates = myTeam ? blackoutDates.filter((row) => row.teamId === myTeam.id) : [];
  const myMatches = myTeam
    ? matches.filter(
        (match) =>
          (match.status === "upcoming" || match.status === "live") &&
          (match.homeTeamId === myTeam.id || match.awayTeamId === myTeam.id),
      )
    : [];
  const scheduleMatches = myTeam ? myMatches : upcoming;
  const completion = profileCompletion(user);

  const stats = [
    { label: "Active tournaments", value: String(activeTournaments.length), icon: Trophy },
    { label: "My tournaments", value: String(myTournaments.length), icon: Trophy },
    { label: "My teams", value: String(myTeams.length), icon: Users },
    { label: myTeam ? "My matches" : "Upcoming matches", value: String(myTeam ? myMatches.length : upcoming.length), icon: CalendarDays },
    { label: "Profile complete", value: `${completion}%`, icon: UserRound },
  ];

  const quickActions = [
    ...(captainTeams.length > 0
      ? [{ label: "Blackout dates", to: "/dashboard/blackout-dates", description: "Mark dates your team cannot play." }]
      : []),
    { label: "My profile", to: "/dashboard/profile", description: "Update details, photo and kit sizes." },
    { label: "My ID card", to: "/dashboard/id-card", description: "View, print or save your player ID." },
    { label: "Browse tournaments", to: "/bapl/tournaments", description: "Find an open competition near you." },
    { label: "News & events", to: "/news", description: "Read match stories and upcoming events." },
    { label: "Contact support", to: "/contact", description: "Reach our tournament operations desk." },
  ];

  return (
    <>
      <PageHero
        eyebrow="User dashboard"
        title="My Dashboard"
        description={`Welcome back, ${user.name.split(" ")[0]}. Your tournaments, teams and match reminders in one place.`}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "My Dashboard" }]}
      />
      <DashboardNav />

      <section className="bg-surface py-12 lg:py-16">
        <Container className="grid gap-6 lg:grid-cols-[1.65fr_1fr] lg:items-start">
          <div className="min-w-0 space-y-6">
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
              {stats.map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="rounded-2xl border border-line bg-white p-5">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-accent">
                      <Icon className="h-5 w-5" strokeWidth={1.9} />
                    </span>
                    <p className="tabular-nums mt-3 font-display text-3xl font-extrabold leading-none text-ink">
                      {stat.value}
                    </p>
                    <p className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                      {stat.label}
                    </p>
                  </div>
                );
              })}
            </div>

            {loading ? (
              <div className="space-y-4">
                <SkeletonBlock className="h-44" />
                <SkeletonBlock className="h-44" />
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
                <p className="font-semibold">Could not load your dashboard.</p>
                <p className="mt-1">{error}</p>
                <button type="button" onClick={() => setReloadKey((key) => key + 1)} className={buttonStyles({ size: "sm", className: "mt-4" })}>
                  Try again
                </button>
              </div>
            ) : (
              <>
                <div>
                  {joinNotice ? (
                    <div className="mb-4 rounded-xl border border-ink/20 bg-accent/30 px-4 py-3 text-sm font-semibold text-ink">
                      {joinNotice}
                    </div>
                  ) : null}
                  <SectionHeading
                    eyebrow="Registered"
                    title="My tournaments"
                    className="mb-5"
                    action={
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setJoinModalOpen(true)}
                          className={buttonStyles({ variant: "accent", size: "sm", className: "px-3.5" })}
                        >
                          <Trophy className="h-3.5 w-3.5" />
                          Join Tournament
                        </button>
                        <Link to="/tournaments" className="inline-flex items-center gap-1 text-sm font-semibold text-ink transition hover:underline">
                          Find more
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    }
                  />
                  {myTournamentCards.length > 0 ? (
                    <div className="grid gap-5 sm:grid-cols-2">
                      {myTournamentCards.map((tournament) => (
                        <TournamentCard key={tournament.id} tournament={tournament} />
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center">
                      <p className="font-display text-xl font-bold text-ink">No tournament registrations yet</p>
                      <p className="mt-1 text-sm text-ink-soft">
                        {myTeam
                          ? "Register your team for an open tournament."
                          : "Join a tournament as a Captain (create a team) or as a Player (select a team)."}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                        <button type="button" onClick={() => setJoinModalOpen(true)} className={buttonStyles({ size: "sm" })}>
                          <Trophy className="h-4 w-4" />
                          Join Tournament
                        </button>
                        <Link to="/tournaments" className={buttonStyles({ variant: "outline", size: "sm" })}>
                          Browse tournaments
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <SectionHeading eyebrow="Schedule" title={myTeam ? "My matches" : "Upcoming matches"} className="mb-5" />
                  {scheduleMatches.length > 0 ? (
                    <div className="space-y-3">
                      {scheduleMatches.slice(0, 3).map((match) => {
                        const matchDate = match.scheduledAt?.slice(0, 10) ?? null;
                        const blackout =
                          myTeam && matchDate
                            ? myBlackoutDates.find(
                                (row) =>
                                  row.date === matchDate &&
                                  (!row.tournamentId || row.tournamentId === match.tournamentId),
                              ) ?? null
                            : null;
                        return (
                        <div
                          key={match.id}
                          className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <p className="font-display text-lg font-bold text-ink">
                              {match.title?.trim() || `${match.homeTeamName ?? "TBC"} vs ${match.awayTeamName ?? "TBC"}`}
                            </p>
                            {blackout ? (
                              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                                <CalendarOff className="h-3.5 w-3.5" />
                                Blackout date
                              </p>
                            ) : null}
                            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
                              <span className="inline-flex items-center gap-1.5">
                                <CalendarDays className="h-3.5 w-3.5" />
                                {formatDateTime(match.scheduledAt)}
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5" />
                                {match.location ?? match.venueName ?? "Venue TBA"}
                              </span>
                            </div>
                          </div>
                          <Link to="/tournaments" className={buttonStyles({ variant: "outline", size: "sm", className: "shrink-0 px-4" })}>
                            View tournaments
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-line bg-white p-6 text-sm text-ink-soft">
                      {myTeam ? "No matches are scheduled for your team right now." : "No upcoming matches are scheduled right now."}
                    </div>
                  )}
                </div>

                {myTeams.length > 0 ? (
                  <div>
                    <SectionHeading eyebrow="Your squads" title="Your teams" className="mb-5" />
                    <div className="grid gap-4 sm:grid-cols-2">
                      {myTeams.map((team, index) => {
                        const isCaptainTeam =
                          Boolean(team.captainName) &&
                          team.captainName!.trim().toLowerCase() === user.name.trim().toLowerCase();
                        const teamBlackouts = blackoutDates.filter((row) => row.teamId === team.id);
                        return (
                          <div
                            key={team.id}
                            className="rounded-2xl border border-line bg-white p-5"
                          >
                            <div className="flex items-center gap-4">
                              <TeamCrest
                                name={team.name}
                                short={team.shortName}
                                tone={index % 2 === 0 ? "gold" : "navy"}
                                className="h-14 w-12"
                              />
                              <div className="min-w-0">
                                <p className="truncate font-display text-xl font-bold text-ink">{team.name}</p>
                                <p className="text-xs text-ink-soft">
                                  {isCaptainTeam ? "Captain" : "Player"} · {team.city}
                                </p>
                              </div>
                            </div>
                            {isCaptainTeam ? (
                              <Link
                                to="/dashboard/blackout-dates"
                                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-ink hover:underline"
                              >
                                <CalendarOff className="h-3.5 w-3.5" />
                                Manage blackout dates
                                {teamBlackouts.length > 0 ? (
                                  <span className="rounded-full bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                                    {teamBlackouts.length}
                                  </span>
                                ) : null}
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div>
                    <SectionHeading eyebrow="Your squads" title="Your teams" className="mb-5" />
                    <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center">
                      <p className="font-display text-xl font-bold text-ink">You have not joined a team yet</p>
                      <p className="mt-1 text-sm text-ink-soft">
                        Join a tournament to create or join a squad, and it will appear here.
                      </p>
                      <Link to="/tournaments" className={buttonStyles({ size: "sm", className: "mt-4" })}>
                        Browse tournaments
                      </Link>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <aside className="space-y-5 lg:sticky lg:top-24">
            <div className="overflow-hidden rounded-2xl bg-ink p-6 text-white">
              <div className="flex items-center gap-4">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-14 w-14 rounded-xl border border-white/15 object-cover"
                  />
                ) : (
                  <span className="grid h-14 w-14 place-items-center rounded-xl bg-accent font-display text-xl font-extrabold text-ink">
                    {user.name
                      .split(" ")
                      .map((part) => part[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-display text-xl font-bold leading-none text-white">{user.name}</p>
                  <p className="mt-1 truncate text-xs text-white/55">{user.email}</p>
                </div>
              </div>

              <div className="mt-5 space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-white/50">Role</span>
                  <span className="text-right text-white/90">{user.roles.map(roleLabel).join(", ")}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-white/50">Phone</span>
                  <span className="text-right text-white/90">{user.phone || "Not added"}</span>
                </div>
              </div>

              <div className="mt-5 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/50">Profile completion</span>
                  <span className="tabular-nums font-bold text-accent">{completion}%</span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${completion}%` }} />
                </div>
              </div>

              <div className="mt-5 space-y-2">
                <Link to="/dashboard/profile" className={buttonStyles({ variant: "accent", size: "sm", className: "w-full justify-center" })}>
                  Edit my profile
                </Link>
                <Link to="/dashboard/id-card" className={buttonStyles({ variant: "outline-dark", size: "sm", className: "w-full justify-center" })}>
                  View my ID card
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-white/75 transition hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-200"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-white p-5 sm:p-6">
              <h3 className="inline-flex items-center gap-2 font-display text-xl font-bold text-ink">
                <Radio className="h-5 w-5 text-ink" />
                Live now
              </h3>
              {live.length > 0 ? (
                <div className="mt-4 space-y-2.5">
                  {live.slice(0, 2).map((match) => (
                    <Link
                      key={match.id}
                      to="/tournaments"
                      className="block rounded-xl border border-line bg-surface px-4 py-3 transition hover:border-ink"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-ink">
                          {match.homeTeamName ?? "TBC"} vs {match.awayTeamName ?? "TBC"}
                        </p>
                        <StatusBadge status="live" />
                      </div>
                      <p className="mt-1 truncate text-xs text-ink-soft">{match.venueName ?? "Venue TBA"}</p>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm text-ink-soft">No live matches right now. Check the schedule for what&apos;s next.</p>
              )}
              <Link to="/tournaments" className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-ink hover:underline">
                Browse tournaments
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-2xl border border-line bg-white p-5 sm:p-6">
              <h3 className="font-display text-xl font-bold text-ink">Quick actions</h3>
              <div className="mt-4 space-y-2">
                {quickActions.map((action) => (
                  <Link
                    key={action.label}
                    to={action.to}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 transition hover:border-ink hover:bg-white"
                  >
                    <div>
                      <p className="text-sm font-semibold text-ink">{action.label}</p>
                      <p className="text-xs text-ink-soft">{action.description}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-ink-soft transition group-hover:translate-x-0.5 group-hover:text-ink" />
                  </Link>
                ))}
              </div>
            </div>

            {user.roles.some((role) => ["super_admin", "tournament_admin"].includes(role)) ? (
              <Link
                to="/admin"
                className="flex items-center gap-3 rounded-2xl border border-line bg-white p-5 transition hover:border-ink"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-accent">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">Admin dashboard</p>
                  <p className="text-xs text-ink-soft">Manage tournaments and schedules.</p>
                </div>
                <ArrowRight className="ml-auto h-4 w-4 text-ink-soft" />
              </Link>
            ) : null}
          </aside>
        </Container>
      </section>

      <JoinTournamentModal
        open={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
        excludeTournamentIds={myTournaments.map((t) => t.id)}
        onSuccess={(result) => {
          setJoinNotice(
            result.role === "captain"
              ? `Registered successfully! Team "${result.team.name}" is now entered.`
              : `Registered successfully! You have joined "${result.team.name}".`,
          );
          setReloadKey((k) => k + 1);
        }}
      />
    </>
  );
}
