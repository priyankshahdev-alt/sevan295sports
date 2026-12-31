import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Ban,
  CalendarDays,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  FilterX,
  Loader2,
  MapPin,
  RefreshCw,
  Trophy,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";

import {
  AdminPageHeader,
  adminCardClass,
  adminSelectPillClass,
  adminButtonStyles as buttonStyles,
} from "@/components/admin/admin-ui";
import {
  api,
  type BlackoutDate,
  type EventItem,
  type GroundBooking,
  type MatchSummary,
  type Team,
  type Tournament,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";

type CalendarView = "month" | "week" | "list";

type EntryKind = "match" | "blackout" | "booking" | "event" | "tournament";

type CalendarEntry = {
  id: string;
  kind: EntryKind;
  dateKey: string;
  time?: string;
  title: string;
  subtitle?: string;
  tone: string;
  status?: string;
  match?: MatchSummary;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function toKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function startOfWeek(date: Date): Date {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() - copy.getDay());
  return copy;
}

function dateKeyOf(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function timeOf(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const match = value.trim().match(/T(\d{2}:\d{2})/) ?? value.trim().match(/^(\d{2}:\d{2})/);
  return match?.[1];
}

function isWeekendKey(key: string): boolean {
  const day = fromKey(key).getDay();
  return day === 0 || day === 6;
}

function longDateLabel(key: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(fromKey(key));
}

function shortDayLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(date);
}

function matchTeamsLabel(match: MatchSummary): string | null {
  if (!match.homeTeamName && !match.awayTeamName) return null;
  return `${match.homeTeamName ?? "TBC"} vs ${match.awayTeamName ?? "TBC"}`;
}

function fixtureTitle(match: MatchSummary): string {
  const teams = matchTeamsLabel(match);
  if (teams) return teams;
  if (match.title?.trim()) return match.title;
  return titleCase(match.entryType || "Match");
}

function matchTone(status: string): string {
  if (status === "live") return "border-red-200 bg-red-50 text-red-800";
  if (status === "completed") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (status === "postponed" || status === "cancelled") return "border-slate-200 bg-slate-100 text-slate-500";
  return "border-sky-200/80 bg-sky-50 text-sky-900";
}

function entryTone(entry: CalendarEntry): string {
  if (entry.kind === "match") return matchTone(entry.status ?? "upcoming");
  if (entry.kind === "blackout") return "border-amber-200 bg-amber-50 text-amber-900";
  if (entry.kind === "booking") return "border-violet-200 bg-violet-50 text-violet-800";
  return "border-lime-200 bg-lime-50 text-lime-900";
}

function entryPriority(entry: CalendarEntry): number {
  if (entry.kind === "match") return 0;
  if (entry.kind === "booking") return 1;
  if (entry.kind === "blackout") return 2;
  return 3;
}

function entryDotClass(entry: CalendarEntry): string {
  if (entry.kind === "match") {
    if (entry.status === "live") return "bg-red-500";
    if (entry.status === "completed") return "bg-emerald-500";
    if (entry.status === "postponed" || entry.status === "cancelled") return "bg-slate-300";
    return "bg-sky-500";
  }
  if (entry.kind === "blackout") return "bg-amber-400";
  if (entry.kind === "booking") return "bg-violet-400";
  return "bg-lime-500";
}

function entryTimeSort(entry: CalendarEntry): string {
  if (entry.kind === "match") return entry.time ?? "99:99";
  if (entry.time) return entry.time;
  if (entry.kind === "blackout") return "00:01";
  if (entry.kind === "booking") return "00:02";
  return "00:03";
}

export function AdminCalendarPage() {
  const { token } = useAuth();
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [blackouts, setBlackouts] = useState<BlackoutDate[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<GroundBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [view, setView] = useState<CalendarView>("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const [tournamentFilter, setTournamentFilter] = useState("all");
  const [teamFilter, setTeamFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [groundFilter, setGroundFilter] = useState("all");
  const [showBlackouts, setShowBlackouts] = useState(true);
  const [showBookings, setShowBookings] = useState(true);
  const [showEvents, setShowEvents] = useState(true);
  const [weekendsOnly, setWeekendsOnly] = useState(false);
  const [showPast, setShowPast] = useState(false);

  const todayKey = toKey(new Date());

  useEffect(() => {
    const onUpdated = () => setReloadKey((key) => key + 1);
    window.addEventListener("acticos:data-updated", onUpdated);
    return () => window.removeEventListener("acticos:data-updated", onUpdated);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      api.matches().catch(() => [] as MatchSummary[]),
      api.tournaments().catch(() => [] as Tournament[]),
      api.teams().catch(() => [] as Team[]),
      token ? api.allBlackoutDates(token).catch(() => [] as BlackoutDate[]) : Promise.resolve([] as BlackoutDate[]),
      token ? api.adminEvents(token).catch(() => api.events().catch(() => [] as EventItem[])) : api.events().catch(() => [] as EventItem[]),
      token ? api.groundBookings(token).catch(() => [] as GroundBooking[]) : Promise.resolve([] as GroundBooking[]),
    ])
      .then(([nextMatches, nextTournaments, nextTeams, nextBlackouts, nextEvents, nextBookings]) => {
        if (!active) return;
        setMatches(nextMatches);
        setTournaments(nextTournaments);
        setTeams(nextTeams);
        setBlackouts(nextBlackouts);
        setEvents(nextEvents);
        setBookings(nextBookings);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load the calendar.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey, token]);

  const tournamentName = (id: string | null) => (id ? tournaments.find((item) => item.id === id)?.name ?? "" : "");

  const groundOptions = useMemo(() => {
    const set = new Set<string>();
    for (const match of matches) {
      const ground = (match.location ?? match.venueName ?? "").trim();
      if (ground) set.add(ground);
    }
    for (const booking of bookings) {
      if (booking.groundName.trim()) set.add(booking.groundName.trim());
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [bookings, matches]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, CalendarEntry[]>();
    const teamScoped = teamFilter !== "all";

    const add = (entry: CalendarEntry) => {
      if (weekendsOnly && !isWeekendKey(entry.dateKey)) return;
      const list = map.get(entry.dateKey) ?? [];
      list.push(entry);
      map.set(entry.dateKey, list);
    };

    for (const match of matches) {
      const dateKey = dateKeyOf(match.scheduledAt);
      if (!dateKey) continue;
      if (statusFilter !== "all" && match.status !== statusFilter) continue;
      if (tournamentFilter !== "all" && match.tournamentId !== tournamentFilter) continue;
      if (teamScoped && match.homeTeamId !== teamFilter && match.awayTeamId !== teamFilter) continue;
      const ground = (match.location ?? match.venueName ?? "").trim();
      if (groundFilter !== "all" && ground.toLowerCase() !== groundFilter.toLowerCase()) continue;
      const tName = tournamentName(match.tournamentId);
      add({
        id: `match-${match.id}`,
        kind: "match",
        dateKey,
        time: timeOf(match.scheduledAt),
        title: fixtureTitle(match),
        subtitle: [tName, ground].filter(Boolean).join(" · "),
        tone: matchTone(match.status),
        status: match.status,
        match,
      });
    }

    if (showBlackouts) {
      for (const blackout of blackouts) {
        if (teamFilter !== "all" && blackout.teamId !== teamFilter) continue;
        if (tournamentFilter !== "all" && blackout.tournamentId && blackout.tournamentId !== tournamentFilter) continue;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(blackout.date)) continue;
        add({
          id: `blackout-${blackout.id}`,
          kind: "blackout",
          dateKey: blackout.date,
          title: `${blackout.teamName ?? "Team"} blackout`,
          subtitle: [blackout.reason, blackout.tournamentName].filter(Boolean).join(" · ") || "Team unavailable",
          tone: "border-amber-200 bg-amber-50 text-amber-900",
        });
      }
    }

    if (showBookings && !teamScoped) {
      for (const booking of bookings) {
        if (tournamentFilter !== "all" && booking.tournamentId && booking.tournamentId !== tournamentFilter) continue;
        if (groundFilter !== "all" && booking.groundName.toLowerCase() !== groundFilter.toLowerCase()) continue;
        const isBlocked = booking.type === "blocked";
        add({
          id: `booking-${booking.id}`,
          kind: "booking",
          dateKey: booking.date,
          time: booking.startTime,
          title: `${booking.groundName} ${isBlocked ? "blocked" : "booked"}`,
          subtitle: `${booking.startTime}–${booking.endTime}${
            booking.tournamentName ? ` · ${booking.tournamentName}` : ""
          }`,
          tone: isBlocked ? "border-rose-200 bg-rose-50 text-rose-700" : "border-violet-200 bg-violet-50 text-violet-800",
        });
      }
    }

    if (showEvents && !teamScoped) {
      for (const event of events) {
        const dateKey = dateKeyOf(event.startDate);
        if (!dateKey) continue;
        add({
          id: `event-${event.id}`,
          kind: "event",
          dateKey,
          title: event.title,
          subtitle: [event.category, event.venue, event.city].filter(Boolean).join(" · "),
          tone: "border-lime-200 bg-lime-50 text-lime-900",
        });
      }
      for (const tournament of tournaments) {
        if (tournamentFilter !== "all" && tournament.id !== tournamentFilter) continue;
        const startKey = dateKeyOf(tournament.startDate);
        const endKey = dateKeyOf(tournament.endDate);
        if (startKey) {
          add({
            id: `tournament-start-${tournament.id}`,
            kind: "tournament",
            dateKey: startKey,
            title: `${tournament.name} starts`,
            subtitle: "Tournament",
            tone: "border-lime-200 bg-lime-50 text-lime-900",
          });
        }
        if (endKey && endKey !== startKey) {
          add({
            id: `tournament-end-${tournament.id}`,
            kind: "tournament",
            dateKey: endKey,
            title: `${tournament.name} ends`,
            subtitle: "Tournament",
            tone: "border-lime-200 bg-lime-50 text-lime-900",
          });
        }
      }
    }

    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          entryPriority(a) - entryPriority(b) ||
          entryTimeSort(a).localeCompare(entryTimeSort(b)) ||
          a.title.localeCompare(b.title),
      );
    }
    return map;
  }, [
    blackouts,
    bookings,
    events,
    groundFilter,
    matches,
    showBlackouts,
    showBookings,
    showEvents,
    statusFilter,
    teamFilter,
    tournamentFilter,
    tournaments,
    weekendsOnly,
  ]);

  const monthCells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const start = addDays(first, -first.getDay());
    return Array.from({ length: 42 }, (_, index) => addDays(start, index));
  }, [cursor]);

  const weekStart = useMemo(() => startOfWeek(cursor), [cursor]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)), [weekStart]);

  const heading =
    view === "week"
      ? `${shortDayLabel(weekStart)} – ${shortDayLabel(addDays(weekStart, 6))}, ${addDays(weekStart, 6).getFullYear()}`
      : new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(cursor);

  const listGroups = useMemo(() => {
    const cursorKey = toKey(cursor);
    return [...entriesByDate.entries()]
      .filter(([dateKey]) => showPast || dateKey >= cursorKey)
      .sort(([a], [b]) => a.localeCompare(b));
  }, [cursor, entriesByDate, showPast]);

  const move = (direction: number) => {
    if (view === "month") {
      setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + direction, 1));
    } else if (view === "week") {
      setCursor(addDays(cursor, direction * 7));
    } else {
      setCursor(addDays(cursor, direction * 7));
    }
  };

  const activeFilterCount = [
    tournamentFilter !== "all",
    teamFilter !== "all",
    statusFilter !== "all",
    groundFilter !== "all",
    weekendsOnly,
    !showBlackouts,
    !showBookings,
    !showEvents,
  ].filter(Boolean).length;

  const clearFilters = () => {
    setTournamentFilter("all");
    setTeamFilter("all");
    setStatusFilter("all");
    setGroundFilter("all");
    setWeekendsOnly(false);
    setShowBlackouts(true);
    setShowBookings(true);
    setShowEvents(true);
  };

  useEffect(() => {
    if (!selectedDay) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedDay(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedDay]);

  const selectedEntries = selectedDay ? entriesByDate.get(selectedDay) ?? [] : [];
  const selectedMatches = selectedEntries.filter((entry) => entry.kind === "match");
  const selectedBlackouts = selectedEntries.filter((entry) => entry.kind === "blackout");
  const selectedBookings = selectedEntries.filter((entry) => entry.kind === "booking");
  const selectedOthers = selectedEntries.filter((entry) => entry.kind === "event" || entry.kind === "tournament");

  return (
    <div className="space-y-5">
      <AdminPageHeader
        eyebrow="Management"
        title="Calendar"
        description="See every match, team blackout date, ground booking and upcoming event in one calendar. Weekend matches are highlighted."
        icon={<CalendarDays className="h-5 w-5" />}
        actions={
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className={buttonStyles({ variant: "outline", size: "sm" })}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        }
      />

      {error ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : null}

      {/* Filters */}
      <div className={cn(adminCardClass, "space-y-3 p-4")}>
        <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
          <select value={tournamentFilter} onChange={(event) => setTournamentFilter(event.target.value)} className={cn(adminSelectPillClass, "w-full min-w-0 sm:w-auto")} aria-label="Filter by tournament">
            <option value="all">All tournaments</option>
            {tournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>{tournament.name}</option>
            ))}
          </select>
          <select value={teamFilter} onChange={(event) => setTeamFilter(event.target.value)} className={cn(adminSelectPillClass, "w-full min-w-0 sm:w-auto")} aria-label="Filter by team">
            <option value="all">All teams</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>{team.name}</option>
            ))}
          </select>
          <select value={groundFilter} onChange={(event) => setGroundFilter(event.target.value)} className={cn(adminSelectPillClass, "w-full min-w-0 sm:w-auto")} aria-label="Filter by ground">
            <option value="all">All grounds</option>
            {groundOptions.map((ground) => (
              <option key={ground} value={ground}>{ground}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={cn(adminSelectPillClass, "w-full min-w-0 sm:w-auto")} aria-label="Filter by match status">
            <option value="all">All statuses</option>
            <option value="upcoming">Upcoming</option>
            <option value="live">Live</option>
            <option value="completed">Completed</option>
            <option value="postponed">Postponed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          {activeFilterCount > 0 ? (
            <button type="button" onClick={clearFilters} className={cn(buttonStyles({ variant: "outline", size: "sm" }), "justify-center sm:justify-start")}>
              <FilterX className="h-3.5 w-3.5" />
              Clear
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={showBlackouts} onChange={(event) => setShowBlackouts(event.target.checked)} className="h-3.5 w-3.5 rounded border-line accent-ink" />
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-300" />
              Team blackouts
            </span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={showBookings} onChange={(event) => setShowBookings(event.target.checked)} className="h-3.5 w-3.5 rounded border-line accent-ink" />
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-violet-300" />
              Ground bookings
            </span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={showEvents} onChange={(event) => setShowEvents(event.target.checked)} className="h-3.5 w-3.5 rounded border-line accent-ink" />
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-lime-300" />
              Events & tournament dates
            </span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={weekendsOnly} onChange={(event) => setWeekendsOnly(event.target.checked)} className="h-3.5 w-3.5 rounded border-line accent-ink" />
            Weekends only
          </label>
          <span className="ml-auto inline-flex items-center gap-2 text-[11px] text-ink-soft">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-200" /> Upcoming
            <span className="h-2.5 w-2.5 rounded-sm bg-red-200" /> Live
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-200" /> Completed
          </span>
        </div>
      </div>

      {/* Calendar shell */}
      <div className={cn(adminCardClass, "p-4 sm:p-5")}>
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center justify-between gap-2 md:justify-start">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => move(-1)}
                aria-label={view === "month" ? "Previous month" : "Previous week"}
                className="grid h-9 w-9 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:bg-surface"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => move(1)}
                aria-label={view === "month" ? "Next month" : "Next week"}
                className="grid h-9 w-9 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:bg-surface"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCursor(new Date());
                  setSelectedDay(null);
                }}
                className="h-9 rounded-full border border-line bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-surface"
              >
                Today
              </button>
            </div>
          </div>

          <h2 className="order-first text-center font-display text-xl font-semibold tracking-[-0.02em] text-ink md:order-none md:min-w-0 md:flex-1 sm:text-2xl">
            {heading}
          </h2>

          <div className="grid grid-cols-3 rounded-full bg-surface p-1 md:flex">
            {(["month", "week", "list"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setView(item)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors sm:px-4",
                  view === item ? "bg-ink text-white shadow-sm" : "text-ink-soft hover:text-ink",
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid min-h-[320px] place-items-center">
            <Loader2 className="h-6 w-6 animate-spin text-ink-soft" />
          </div>
        ) : view === "month" ? (
          <div className="mt-4 sm:mt-5">
            <div className="grid grid-cols-7 gap-1 px-0.5 pb-1.5 sm:gap-1.5 sm:px-1 sm:pb-2">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className={cn(
                    "truncate text-center text-[9px] font-semibold uppercase tracking-[0.06em] sm:text-[10px] sm:tracking-[0.12em]",
                    day === "Sun" || day === "Sat" ? "text-ink" : "text-ink-soft/70",
                  )}
                >
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {monthCells.map((date) => {
                const key = toKey(date);
                const inMonth = date.getMonth() === cursor.getMonth();
                const isToday = key === todayKey;
                const weekend = date.getDay() === 0 || date.getDay() === 6;
                const entries = entriesByDate.get(key) ?? [];
                return (
                  <div
                    key={key}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedDay(key)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedDay(key);
                      }
                    }}
                    className={cn(
                      "flex min-h-[74px] min-w-0 cursor-pointer flex-col gap-1 overflow-hidden rounded-xl border p-1 text-left transition-colors sm:min-h-[116px] sm:gap-1.5 sm:rounded-2xl sm:p-2",
                      inMonth ? "bg-white" : "bg-surface/50",
                      weekend && inMonth && !isToday && "bg-[#f5f9ef]",
                      weekend && !inMonth && "bg-[#f5f9ef]/60",
                      isToday ? "border-ink/30 bg-[#e5f0d9] shadow-sm" : "border-[#ecece7] hover:border-ink/20",
                    )}
                  >
                    <div className="flex min-w-0 items-center justify-between gap-0.5">
                      <span
                        className={cn(
                          "grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-semibold tabular-nums sm:h-6 sm:min-w-6 sm:text-xs",
                          isToday ? "bg-ink text-white" : inMonth ? "text-ink" : "text-ink-soft/45",
                        )}
                      >
                        {date.getDate()}
                      </span>
                      {isToday ? (
                        <span className="hidden truncate text-[8px] font-bold uppercase tracking-[0.12em] text-ink-soft sm:inline">Today</span>
                      ) : weekend && inMonth ? (
                        <span className="hidden truncate text-[8px] font-semibold uppercase tracking-wide text-ink-soft/60 md:inline">Weekend</span>
                      ) : null}
                    </div>

                    {/* Mobile: compact event dots so the whole month stays readable. */}
                    <div className={cn("flex min-w-0 flex-1 flex-col justify-end gap-1 sm:hidden", !inMonth && "opacity-55")}>
                      {entries.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-0.5">
                          {entries.slice(0, 4).map((entry) => (
                            <span
                              key={entry.id}
                              className={cn("h-1.5 w-1.5 rounded-full", entryDotClass(entry))}
                              title={`${entry.time ? `${entry.time} · ` : ""}${entry.title}`}
                            />
                          ))}
                          {entries.length > 4 ? (
                            <span className="text-[8px] font-bold leading-none text-ink-soft">+{entries.length - 4}</span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    {/* Tablet/Desktop: readable entry chips, matches first. */}
                    <div className={cn("hidden min-w-0 flex-1 flex-col gap-1 sm:flex", !inMonth && "opacity-55")}>
                      {entries.slice(0, 3).map((entry) => (
                        <div
                          key={entry.id}
                          className={cn(
                            "flex min-w-0 items-center gap-1 truncate rounded-lg border px-1.5 py-1 text-[10px] font-medium leading-tight",
                            entryTone(entry),
                          )}
                          title={`${entry.time ? `${entry.time} · ` : ""}${entry.title}${entry.subtitle ? ` — ${entry.subtitle}` : ""}`}
                        >
                          {entry.kind === "blackout" ? <CalendarOff className="h-2.5 w-2.5 shrink-0" /> : null}
                          {entry.kind === "booking" ? <MapPin className="h-2.5 w-2.5 shrink-0" /> : null}
                          {entry.kind === "match" ? <Clock className="h-2.5 w-2.5 shrink-0 opacity-70" /> : null}
                          {entry.kind === "tournament" ? <Trophy className="h-2.5 w-2.5 shrink-0 opacity-80" /> : null}
                          {entry.kind === "event" ? <CalendarDays className="h-2.5 w-2.5 shrink-0 opacity-80" /> : null}
                          <span className="truncate">
                            {entry.time ? `${entry.time} ` : ""}
                            {entry.title}
                          </span>
                        </div>
                      ))}
                      {entries.length > 3 ? (
                        <span className="px-1 text-[10px] font-semibold text-ink-soft">+{entries.length - 3} more</span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-ink-soft sm:hidden">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sky-500" /> Match</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" /> Blackout</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-violet-400" /> Booking</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-lime-500" /> Event / tournament</span>
            </div>
          </div>
        ) : view === "week" ? (
          <div className="mt-4 pb-2 sm:mt-5 sm:overflow-x-auto">
            <div className="grid grid-cols-1 gap-2 sm:min-w-[760px] sm:grid-cols-7">
              {weekDays.map((date) => {
                const key = toKey(date);
                const isToday = key === todayKey;
                const weekend = date.getDay() === 0 || date.getDay() === 6;
                const entries = entriesByDate.get(key) ?? [];
                return (
                  <div
                    key={key}
                    className={cn(
                      "flex min-h-0 flex-col gap-2 rounded-2xl border p-2.5 sm:min-h-[340px]",
                      weekend ? "border-[#e4eed7] bg-[#f5f9ef]" : "border-[#ecece7] bg-white",
                      isToday && "border-ink/30 bg-[#e5f0d9] shadow-sm",
                    )}
                  >
                    <button type="button" onClick={() => setSelectedDay(key)} className="flex items-center justify-between gap-2 rounded-lg px-1 py-0.5 text-left">
                      <div>
                        <p className={cn("text-[10px] font-semibold uppercase tracking-wider", weekend ? "text-ink" : "text-ink-soft/70")}>
                          {WEEKDAYS[date.getDay()]}
                        </p>
                        <p className={cn("text-sm font-semibold", isToday ? "text-ink" : "text-ink")}>{shortDayLabel(date)}</p>
                      </div>
                      {isToday ? (
                        <span className="rounded-full bg-ink px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">Today</span>
                      ) : null}
                    </button>
                    <div className="flex flex-1 flex-col gap-1.5">
                      {entries.length === 0 ? (
                        <p className="px-1 text-[11px] text-ink-soft/60">No entries</p>
                      ) : (
                        entries.map((entry) => (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => setSelectedDay(key)}
                            className={cn("rounded-lg border px-2 py-1.5 text-left text-[11px] leading-tight transition-opacity hover:opacity-85", entryTone(entry))}
                          >
                            <span className="flex items-center gap-1 font-semibold">
                              {entry.time ? <span className="tabular-nums">{entry.time}</span> : null}
                              <span className="truncate">{entry.title}</span>
                            </span>
                            {entry.subtitle ? <span className="mt-0.5 block truncate text-[10px] opacity-75">{entry.subtitle}</span> : null}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-ink-soft">
                {listGroups.length} day{listGroups.length === 1 ? "" : "s"} with entries
              </p>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink">
                <input type="checkbox" checked={showPast} onChange={(event) => setShowPast(event.target.checked)} className="h-3.5 w-3.5 rounded border-line accent-ink" />
                Include past dates
              </label>
            </div>
            {listGroups.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line p-10 text-center">
                <CalendarDays className="mx-auto h-7 w-7 text-ink-soft/50" />
                <p className="mt-3 text-sm font-medium text-ink">Nothing scheduled</p>
                <p className="mt-1 text-xs text-ink-soft">No matches or team entries match these filters from this date onward.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {listGroups.map(([dateKey, entries]) => (
                  <div key={dateKey} className={cn("overflow-hidden rounded-xl border", isWeekendKey(dateKey) ? "border-[#dceacb] bg-[#f8fbf3]" : "border-line bg-white")}>
                    <button
                      type="button"
                      onClick={() => setSelectedDay(dateKey)}
                      className="flex w-full items-center justify-between gap-2 border-b border-line/70 px-4 py-2.5 text-left"
                    >
                      <span className="text-sm font-semibold text-ink">
                        {longDateLabel(dateKey)}
                        {dateKey === todayKey ? (
                          <span className="ml-2 rounded-full bg-ink px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">Today</span>
                        ) : null}
                        {isWeekendKey(dateKey) ? (
                          <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-ink-soft">Weekend</span>
                        ) : null}
                      </span>
                      <span className="text-[11px] text-ink-soft">{entries.length} entr{entries.length === 1 ? "y" : "ies"}</span>
                    </button>
                    <div className="divide-y divide-line/60">
                      {entries.map((entry) => (
                        <div key={entry.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-xs">
                          <span className={cn("inline-flex h-6 w-16 shrink-0 items-center justify-center rounded-md border text-[10px] font-semibold tabular-nums", entryTone(entry))}>
                            {entry.time ?? (entry.kind === "blackout" ? "All day" : "—")}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-ink">{entry.title}</p>
                            {entry.subtitle ? <p className="truncate text-[11px] text-ink-soft">{entry.subtitle}</p> : null}
                          </div>
                          {entry.kind === "match" && entry.status ? (
                            <span className={cn("rounded-md border px-1.5 py-0.5 text-[10px] font-medium capitalize", matchTone(entry.status))}>
                              {entry.status}
                            </span>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Day detail panel */}
      {selectedDay ? (
        <div
          className="fixed inset-0 z-[90] flex justify-end bg-ink/50 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedDay(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`Schedule for ${longDateLabel(selectedDay)}`}
        >
          <div className="flex h-full w-full max-w-md flex-col overflow-hidden bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-soft">Day overview</p>
                <h2 className="mt-1 font-display text-xl font-semibold tracking-[-0.02em] text-ink">
                  {longDateLabel(selectedDay)}
                </h2>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {selectedDay === todayKey ? (
                    <span className="rounded-full bg-ink px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">Today</span>
                  ) : null}
                  {isWeekendKey(selectedDay) ? (
                    <span className="rounded-full bg-lime-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-lime-900">Weekend</span>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                aria-label="Close day panel"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {selectedEntries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line p-8 text-center">
                  <CalendarDays className="mx-auto h-6 w-6 text-ink-soft/50" />
                  <p className="mt-2 text-sm font-medium text-ink">Nothing on this day</p>
                  <p className="mt-1 text-xs text-ink-soft">No matches, blackouts or bookings match the current filters.</p>
                </div>
              ) : (
                <>
                  {selectedMatches.length > 0 ? (
                    <div>
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                        <Trophy className="h-3.5 w-3.5" />
                        Matches ({selectedMatches.length})
                      </h3>
                      <div className="space-y-2">
                        {selectedMatches.map((entry) => {
                          const match = entry.match;
                          return (
                            <div key={entry.id} className={cn("rounded-xl border p-3", matchTone(entry.status ?? "upcoming"))}>
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold leading-snug">{entry.title}</p>
                                  {entry.subtitle ? <p className="mt-1 text-xs opacity-80">{entry.subtitle}</p> : null}
                                </div>
                                <span className="shrink-0 rounded-md border border-current/20 bg-white/60 px-1.5 py-0.5 text-[10px] font-semibold capitalize">
                                  {entry.status}
                                </span>
                              </div>
                              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] opacity-80">
                                {entry.time ? (
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {entry.time}
                                  </span>
                                ) : (
                                  <span>Time TBA</span>
                                )}
                                {match?.entryType && match.entryType !== "match" ? <span>{titleCase(match.entryType)}</span> : null}
                                {match?.title?.trim() && match.title.trim() !== entry.title ? <span>{match.title.trim()}</span> : null}
                                {match?.matchNumber ? <span>{match.matchNumber}</span> : null}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {selectedBlackouts.length > 0 ? (
                    <div>
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                        <CalendarOff className="h-3.5 w-3.5" />
                        Team blackouts ({selectedBlackouts.length})
                      </h3>
                      <div className="space-y-2">
                        {selectedBlackouts.map((entry) => (
                          <div key={entry.id} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                            <p className="text-sm font-semibold">{entry.title}</p>
                            {entry.subtitle ? <p className="mt-0.5 text-xs text-amber-900/80">{entry.subtitle}</p> : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {selectedBookings.length > 0 ? (
                    <div>
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                        <MapPin className="h-3.5 w-3.5" />
                        Ground bookings ({selectedBookings.length})
                      </h3>
                      <div className="space-y-2">
                        {selectedBookings.map((entry) => (
                          <div key={entry.id} className={cn("rounded-xl border p-3", entryTone(entry))}>
                            <p className="flex items-center gap-1.5 text-sm font-semibold">
                              {entry.title.startsWith("blocked") || entry.title.includes("blocked") ? <Ban className="h-3.5 w-3.5" /> : null}
                              {entry.title}
                            </p>
                            {entry.subtitle ? <p className="mt-0.5 text-xs opacity-80">{entry.subtitle}</p> : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {selectedOthers.length > 0 ? (
                    <div>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">Events & tournaments</h3>
                      <div className="space-y-2">
                        {selectedOthers.map((entry) => (
                          <div key={entry.id} className={cn("rounded-xl border p-3", entryTone(entry))}>
                            <p className="text-sm font-semibold">{entry.title}</p>
                            {entry.subtitle ? <p className="mt-0.5 text-xs opacity-80">{entry.subtitle}</p> : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-line px-4 py-4 sm:flex sm:flex-wrap sm:px-5">
              <Link to="/admin/matches" className={cn(buttonStyles({ variant: "outline", size: "sm" }), "justify-center")}>
                <CalendarDays className="h-4 w-4" />
                Manage matches
              </Link>
              <Link to="/admin/auto-scheduling" className={cn(buttonStyles({ variant: "outline", size: "sm" }), "justify-center")}>
                <Clock className="h-4 w-4" />
                Auto scheduling
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
