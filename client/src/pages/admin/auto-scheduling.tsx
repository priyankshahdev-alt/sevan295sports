import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  ListChecks,
  Loader2,
  MapPin,
  Pencil,
  Play,
  RefreshCw,
  Sparkles,
  Undo2,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";

import {
  AdminPageHeader,
  adminCardClass,
  adminFieldClass,
  adminFilterTabClass,
  adminLabelClass,
  adminButtonStyles as buttonStyles,
} from "@/components/admin/admin-ui";
import {
  api,
  type BlackoutDate,
  type GroundBooking,
  type MatchSummary,
  type ScheduleFixtureInput,
  type SchedulePreviewResult,
  type Team,
  type Tournament,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Tab = "setup" | "preview";
type FormatMode = "single" | "double" | "custom";
type FinalsMode = "none" | "top2" | "top4" | "top8";

type GeneratedFixture = ScheduleFixtureInput & {
  roundLabel: string;
  roundOrder: number;
  stage: "league" | "final";
};

type ScheduleMatch = SchedulePreviewResult["scheduled"][number];

type TeamScheduleRow = {
  opponent: string;
  matchNumber: string;
  date: string;
  time: string;
  ground: string;
  roundLabel: string | null;
};

type EditDraft = {
  date: string;
  time: string;
  location: string;
};

const finalsNeeds: Record<FinalsMode, number> = {
  none: 0,
  top2: 2,
  top4: 4,
  top8: 8,
};

function isoDateKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function isTbdId(id: string | null | undefined): boolean {
  return Boolean(id && id.startsWith("__tbd_"));
}

function addMinutesToTime(time: string, minutes: number): string {
  const match = time.match(/^(\d{2}):(\d{2})$/);
  if (!match) return time;
  const total = Math.min(23 * 60 + 59, Number(match[1]) * 60 + Number(match[2]) + minutes);
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function formatScheduleDateTime(date: string, time?: string | null): string {
  const safeTime = time && /^\d{2}:\d{2}$/.test(time) ? time : "00:00";
  const parsed = new Date(`${date}T${safeTime}:00`);
  if (Number.isNaN(parsed.getTime())) return time ? `${date} ${time}` : date;
  const datePart = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
    .format(parsed)
    .replace(/\s+/g, "-");
  if (!time) return datePart;
  const timePart = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(parsed)
    .toLowerCase()
    .replace(/\s+/g, "");
  return `${datePart} ${timePart}`;
}

function roundRobinRounds(teamIds: string[]): [string, string][][] {
  const roster = [...teamIds];
  if (roster.length % 2 === 1) roster.push("__bye__");
  const count = roster.length;
  const rounds: [string, string][][] = [];
  const order = [...roster];
  for (let round = 0; round < count - 1; round += 1) {
    const pairs: [string, string][] = [];
    for (let index = 0; index < count / 2; index += 1) {
      const a = order[index];
      const b = order[count - 1 - index];
      if (a !== "__bye__" && b !== "__bye__") pairs.push([a, b]);
    }
    rounds.push(pairs);
    const fixed = order[0];
    const rest = order.slice(1);
    rest.unshift(rest.pop() as string);
    order.splice(0, order.length, fixed, ...rest);
  }
  return rounds;
}

function buildCustomFixtures(teamIds: string[], target: number): GeneratedFixture[] {
  const fixtures: GeneratedFixture[] = [];
  const counts = new Map<string, number>(teamIds.map((id) => [id, 0]));
  const pairCounts = new Map<string, number>();
  let roundNo = 0;
  const maxRounds = target * 2 + teamIds.length * 2 + 20;

  while (roundNo < maxRounds) {
    const available = teamIds
      .filter((id) => (counts.get(id) ?? 0) < target)
      .sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0) || a.localeCompare(b));
    if (available.length < 2) break;

    const pairs: [string, string][] = [];
    while (available.length >= 2) {
      const a = available.shift() as string;
      let bestIndex = 0;
      let bestScore = Number.POSITIVE_INFINITY;
      for (let index = 0; index < available.length; index += 1) {
        const b = available[index];
        const repeats = pairCounts.get([a, b].sort().join("|")) ?? 0;
        const score = repeats * 100 + Math.abs((counts.get(a) ?? 0) - (counts.get(b) ?? 0)) * 10 + index;
        if (score < bestScore) {
          bestScore = score;
          bestIndex = index;
        }
      }
      const b = available.splice(bestIndex, 1)[0];
      pairs.push([a, b]);
    }
    if (pairs.length === 0) break;

    roundNo += 1;
    pairs.forEach(([a, b], index) => {
      const swap = (roundNo + index) % 2 === 0;
      const home = swap ? a : b;
      const away = swap ? b : a;
      fixtures.push({
        homeTeamId: home,
        awayTeamId: away,
        roundLabel: `Round ${roundNo}`,
        roundOrder: roundNo,
        stage: "league",
      });
      counts.set(home, (counts.get(home) ?? 0) + 1);
      counts.set(away, (counts.get(away) ?? 0) + 1);
      const key = [home, away].sort().join("|");
      pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
    });
  }
  return fixtures;
}

function buildLeagueFixtures(
  teamIds: string[],
  mode: FormatMode,
  customMatchesPerTeam: number,
): GeneratedFixture[] {
  if (teamIds.length < 2) return [];
  if (mode === "custom") {
    return buildCustomFixtures(teamIds, Math.max(1, Math.floor(customMatchesPerTeam) || 1));
  }

  const fixtures: GeneratedFixture[] = [];
  const rounds = roundRobinRounds(teamIds);
  const legs = mode === "double" ? 2 : 1;
  let roundNo = 0;
  for (let leg = 0; leg < legs; leg += 1) {
    rounds.forEach((pairs, roundIndex) => {
      roundNo += 1;
      pairs.forEach(([a, b], index) => {
        const baseSwap = (roundIndex + index) % 2 === 0;
        const swap = leg === 1 ? !baseSwap : baseSwap;
        fixtures.push({
          homeTeamId: swap ? a : b,
          awayTeamId: swap ? b : a,
          roundLabel: `Round ${roundNo}`,
          roundOrder: roundNo,
          stage: "league",
        });
      });
    });
  }
  return fixtures;
}

function buildFinalFixtures(mode: FinalsMode, leagueRounds: number): GeneratedFixture[] {
  if (mode === "none") return [];

  const make = (key: string, homeName: string, awayName: string, roundLabel: string, offset: number): GeneratedFixture => ({
    homeTeamId: `__tbd_${key}_home`,
    awayTeamId: `__tbd_${key}_away`,
    homeTeamName: homeName,
    awayTeamName: awayName,
    roundLabel,
    roundOrder: leagueRounds + offset,
    stage: "final",
  });

  if (mode === "top2") {
    return [make("final", "League #1", "League #2", "Final", 1)];
  }
  if (mode === "top4") {
    return [
      make("sf1", "League #1", "League #4", "Semi-final 1", 1),
      make("sf2", "League #2", "League #3", "Semi-final 2", 1),
      make("final", "Winner Semi-final 1", "Winner Semi-final 2", "Final", 2),
    ];
  }
  return [
    make("qf1", "League #1", "League #8", "Quarter-final 1", 1),
    make("qf2", "League #2", "League #7", "Quarter-final 2", 1),
    make("qf3", "League #3", "League #6", "Quarter-final 3", 1),
    make("qf4", "League #4", "League #5", "Quarter-final 4", 1),
    make("sf1", "Winner Quarter-final 1", "Winner Quarter-final 4", "Semi-final 1", 2),
    make("sf2", "Winner Quarter-final 2", "Winner Quarter-final 3", "Semi-final 2", 2),
    make("final", "Winner Semi-final 1", "Winner Semi-final 2", "Final", 3),
  ];
}

export function AdminAutoSchedulingPage() {
  const { token } = useAuth();
  const [tab, setTab] = useState<Tab>("setup");

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [bookings, setBookings] = useState<GroundBooking[]>([]);
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [blackouts, setBlackouts] = useState<BlackoutDate[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedTournamentId, setSelectedTournamentId] = useState("");
  const selectedTournament = useMemo(
    () => tournaments.find((tournament) => tournament.id === selectedTournamentId) ?? null,
    [selectedTournamentId, tournaments],
  );

  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [formatMode, setFormatMode] = useState<FormatMode>("single");
  const [matchesPerTeam, setMatchesPerTeam] = useState("5");
  const [finalsMode, setFinalsMode] = useState<FinalsMode>("top2");
  const [allowConsecutiveDays, setAllowConsecutiveDays] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [preview, setPreview] = useState<SchedulePreviewResult | null>(null);
  const [previewView, setPreviewView] = useState<"date" | "team">("team");
  const [teamFilterView, setTeamFilterView] = useState("all");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<EditDraft>({ date: "", time: "", location: "" });
  const [publishing, setPublishing] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [publishedRun, setPublishedRun] = useState<{ runId: string; count: number } | null>(null);

  /* ----------------------------- initial data ----------------------------- */
  useEffect(() => {
    let active = true;
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    Promise.all([
      api.tournaments().catch(() => [] as Tournament[]),
      api.teams().catch(() => [] as Team[]),
      api.groundBookings(token).catch(() => [] as GroundBooking[]),
      api.matches().catch(() => [] as MatchSummary[]),
      api.allBlackoutDates(token).catch(() => [] as BlackoutDate[]),
    ])
      .then(([nextTournaments, nextTeams, nextBookings, nextMatches, nextBlackouts]) => {
        if (!active) return;
        setTournaments(nextTournaments);
        setTeams(nextTeams);
        setBookings(nextBookings);
        setMatches(nextMatches);
        setBlackouts(nextBlackouts);
        setSelectedTournamentId((current) => {
          if (current && nextTournaments.some((item) => item.id === current)) return current;
          return nextTournaments[0]?.id ?? "";
        });
      })
      .catch((caught) => {
        if (active) setLoadError(caught instanceof Error ? caught.message : "Unable to load scheduling data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey, token]);

  useEffect(() => {
    if (!selectedTournamentId) {
      setSelectedTeamIds([]);
      return;
    }
    const assigned = teams.filter((team) => team.tournamentId === selectedTournamentId);
    setSelectedTeamIds((assigned.length > 0 ? assigned : teams).map((team) => team.id));
    setPreview(null);
    setEditingIndex(null);
  }, [selectedTournamentId, teams]);

  useEffect(() => {
    if (selectedTeamIds.length === 0) return;
    const needed = finalsNeeds[finalsMode];
    if (selectedTeamIds.length < needed) setFinalsMode("none");
  }, [finalsMode, selectedTeamIds.length]);

  const resetPreview = () => {
    setPreview(null);
    setEditingIndex(null);
    setGenError(null);
    setPublishedRun(null);
  };

  const selectedTournamentStart = isoDateKey(selectedTournament?.startDate);
  const selectedTournamentEnd = isoDateKey(selectedTournament?.endDate);

  const compatibleBookings = useMemo(() => {
    return bookings.filter((booking) => {
      if (booking.type !== "available") return false;
      if (booking.tournamentId && booking.tournamentId !== selectedTournamentId) return false;
      if (selectedTournamentStart && booking.date < selectedTournamentStart) return false;
      if (selectedTournamentEnd && booking.date > selectedTournamentEnd) return false;
      return true;
    });
  }, [bookings, selectedTournamentEnd, selectedTournamentId, selectedTournamentStart]);

  const existingTournamentMatches = useMemo(
    () => matches.filter((match) => match.tournamentId === selectedTournamentId && match.entryType === "match").length,
    [matches, selectedTournamentId],
  );

  const activeBlackoutCount = useMemo(
    () =>
      blackouts.filter(
        (row) =>
          selectedTeamIds.includes(row.teamId) &&
          (!row.tournamentId || row.tournamentId === selectedTournamentId),
      ).length,
    [blackouts, selectedTeamIds, selectedTournamentId],
  );

  const participatingTeamIds = useMemo(
    () => teams.filter((team) => selectedTeamIds.includes(team.id)).map((team) => team.id),
    [selectedTeamIds, teams],
  );
  const selectedTeamCount = participatingTeamIds.length;

  const customTarget = Math.max(1, Math.floor(Number(matchesPerTeam) || 0));
  const leagueFixtures = useMemo(
    () => buildLeagueFixtures(participatingTeamIds, formatMode, customTarget),
    [customTarget, formatMode, participatingTeamIds],
  );
  const leagueRounds = useMemo(
    () => leagueFixtures.reduce((max, fixture) => Math.max(max, fixture.roundOrder ?? 0), 0),
    [leagueFixtures],
  );
  const finalFixtures = useMemo(() => buildFinalFixtures(finalsMode, leagueRounds), [finalsMode, leagueRounds]);
  const allFixtures = useMemo(() => [...leagueFixtures, ...finalFixtures], [finalFixtures, leagueFixtures]);

  const teamMatchCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of participatingTeamIds) counts.set(id, 0);
    for (const fixture of leagueFixtures) {
      if (counts.has(fixture.homeTeamId)) {
        counts.set(fixture.homeTeamId, (counts.get(fixture.homeTeamId) ?? 0) + 1);
      }
      if (counts.has(fixture.awayTeamId)) {
        counts.set(fixture.awayTeamId, (counts.get(fixture.awayTeamId) ?? 0) + 1);
      }
    }
    return counts;
  }, [leagueFixtures, participatingTeamIds]);

  const perTeamValues = [...teamMatchCounts.values()];
  const minPerTeam = perTeamValues.length ? Math.min(...perTeamValues) : 0;
  const maxPerTeam = perTeamValues.length ? Math.max(...perTeamValues) : 0;
  const perTeamLabel =
    perTeamValues.length === 0
      ? "—"
      : minPerTeam === maxPerTeam
        ? `${minPerTeam} per team`
        : `${minPerTeam}–${maxPerTeam} per team`;

  const formatLabel =
    formatMode === "single"
      ? "Single round robin"
      : formatMode === "double"
        ? "Double round robin"
        : `Custom · ${customTarget} matches / team`;

  const finalsLabel =
    finalsMode === "none"
      ? "No finals"
      : finalsMode === "top2"
        ? "Final (Top 2)"
        : finalsMode === "top4"
          ? "Semi-finals + Final (Top 4)"
          : "Quarter-finals + Semi-finals + Final (Top 8)";

  const toggleTeam = (teamId: string) => {
    resetPreview();
    setSelectedTeamIds((current) =>
      current.includes(teamId) ? current.filter((id) => id !== teamId) : [...current, teamId],
    );
  };

  const handleTournamentChange = (value: string) => {
    setSelectedTournamentId(value);
    resetPreview();
    setGenError(null);
    setNotice(null);
    const tournament = tournaments.find((item) => item.id === value) ?? null;
    if (tournament) {
      setAllowConsecutiveDays((tournament.minRestDays ?? 0) === 0);
      if (tournament.maxMatchesPerTeam > 0) setMatchesPerTeam(String(tournament.maxMatchesPerTeam));
    }
  };

  const handleGenerate = async () => {
    if (!token || !selectedTournament) {
      setGenError("Select a tournament first.");
      return;
    }
    const rawTarget = Number(matchesPerTeam);
    if (formatMode === "custom" && (!Number.isFinite(rawTarget) || rawTarget < 1 || rawTarget > 100)) {
      setGenError("Enter a valid number of matches per team (1–100).");
      return;
    }
    if (selectedTeamCount < 2) {
      setGenError("Select at least 2 teams.");
      return;
    }
    if (selectedTeamCount < finalsNeeds[finalsMode]) {
      setGenError("Select enough teams for the chosen finals format.");
      return;
    }
    if (!selectedTournamentStart || !selectedTournamentEnd) {
      setGenError("Set the tournament start and end dates before generating a schedule.");
      return;
    }
    if (selectedTournamentEnd < selectedTournamentStart) {
      setGenError("The tournament end date must be after its start date.");
      return;
    }
    if (allFixtures.length === 0) {
      setGenError("No fixtures could be generated. Check the teams and format.");
      return;
    }
    if (allFixtures.length > 500) {
      setGenError(`This format creates ${allFixtures.length} matches. The schedule supports up to 500 matches at a time — reduce teams or matches per team.`);
      return;
    }

    setGenerating(true);
    setGenError(null);
    setNotice(null);
    setPublishedRun(null);
    setEditingIndex(null);
    try {
      const appearances = participatingTeamIds.map((id) => teamMatchCounts.get(id) ?? 0);
      const maxAppearances = appearances.length ? Math.max(...appearances) : 0;
      const finalRoundsForTeam = finalsMode === "top8" ? 3 : finalsMode === "top4" ? 2 : finalsMode === "top2" ? 1 : 0;
      const pairKeys = leagueFixtures.map((fixture) =>
        [fixture.homeTeamId, fixture.awayTeamId].sort().join("|"),
      );
      const needsRepeatedOpponents = new Set(pairKeys).size < pairKeys.length;

      const updatedTournament = await api.updateTournament(token, selectedTournament.id, {
        maxMatchesPerTeam: maxAppearances + finalRoundsForTeam,
        allowRepeatedOpponents: needsRepeatedOpponents,
        minRestDays: allowConsecutiveDays ? 0 : 1,
      });
      setTournaments((current) =>
        current.map((item) => (item.id === updatedTournament.id ? updatedTournament : item)),
      );

      const result = await api.generateSchedule(token, {
        tournamentId: selectedTournament.id,
        fixtures: allFixtures.map((fixture) => ({
          homeTeamId: fixture.homeTeamId,
          awayTeamId: fixture.awayTeamId,
          homeTeamName: fixture.homeTeamName,
          awayTeamName: fixture.awayTeamName,
          roundLabel: fixture.roundLabel,
          roundOrder: fixture.roundOrder,
          stage: fixture.stage,
        })),
        bookingIds: compatibleBookings.map((booking) => booking.id),
      });
      setPreview(result);
      setPreviewView("team");
      setTeamFilterView("all");
      setTab("preview");
      setNotice(`Schedule generated: ${result.stats.scheduled} of ${result.stats.fixtures} matches placed.`);
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      setGenError(caught instanceof Error ? caught.message : "Unable to generate the schedule.");
    } finally {
      setGenerating(false);
    }
  };

  const previewByDate = useMemo(() => {
    const groups = new Map<string, { match: ScheduleMatch; index: number }[]>();
    (preview?.scheduled ?? []).forEach((match, index) => {
      const list = groups.get(match.date) ?? [];
      list.push({ match, index });
      groups.set(match.date, list);
    });
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [preview]);

  const teamSchedules = useMemo(() => {
    const rowsByTeam = new Map<string, TeamScheduleRow[]>();
    const namesByTeam = new Map<string, string>();
    for (const match of preview?.scheduled ?? []) {
      if (isTbdId(match.homeTeamId) || isTbdId(match.awayTeamId)) continue;
      namesByTeam.set(match.homeTeamId, match.homeTeamName);
      namesByTeam.set(match.awayTeamId, match.awayTeamName);
      const base = {
        matchNumber: match.matchNumber,
        date: match.date,
        time: match.time,
        ground: match.location?.trim() || "Ground TBD",
        roundLabel: match.roundLabel,
      };
      const homeRows = rowsByTeam.get(match.homeTeamId) ?? [];
      homeRows.push({ ...base, opponent: match.awayTeamName });
      rowsByTeam.set(match.homeTeamId, homeRows);
      const awayRows = rowsByTeam.get(match.awayTeamId) ?? [];
      awayRows.push({ ...base, opponent: match.homeTeamName });
      rowsByTeam.set(match.awayTeamId, awayRows);
    }
    return [...rowsByTeam.entries()]
      .map(([teamId, rows]) => ({
        teamId,
        teamName: namesByTeam.get(teamId) ?? teams.find((team) => team.id === teamId)?.name ?? "Team",
        rows: rows
          .slice()
          .sort(
            (a, b) =>
              a.date.localeCompare(b.date) ||
              a.time.localeCompare(b.time) ||
              a.matchNumber.localeCompare(b.matchNumber),
          ),
      }))
      .sort((a, b) => a.teamName.localeCompare(b.teamName));
  }, [preview, teams]);

  const filteredTeamSchedules = useMemo(
    () => (teamFilterView === "all" ? teamSchedules : teamSchedules.filter((item) => item.teamId === teamFilterView)),
    [teamFilterView, teamSchedules],
  );

  const finalMatches = useMemo(
    () => (preview?.scheduled ?? []).filter((match) => isTbdId(match.homeTeamId) || isTbdId(match.awayTeamId)),
    [preview],
  );

  const startEditing = (index: number, match: ScheduleMatch) => {
    setEditingIndex(index);
    setEditDraft({ date: match.date, time: match.time, location: match.location ?? "" });
    setGenError(null);
  };

  const saveEdit = (index: number) => {
    if (!preview) return;
    const date = editDraft.date.trim();
    const time = editDraft.time.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
      setGenError("Choose a valid date and time before saving.");
      return;
    }
    const location = editDraft.location.trim() || "Ground TBD";
    const endTime = addMinutesToTime(time, preview.rules.matchDurationMinutes);
    setPreview((current) =>
      current
        ? {
            ...current,
            scheduled: current.scheduled.map((item, itemIndex) =>
              itemIndex === index
                ? { ...item, date, time, endTime, scheduledAt: `${date}T${time}`, location }
                : item,
            ),
          }
        : current,
    );
    setEditingIndex(null);
    setGenError(null);
  };

  const handlePublish = async () => {
    if (!token || !selectedTournament || !preview || preview.scheduled.length === 0) return;
    if (
      preview.unplaced.length > 0 &&
      !window.confirm(
        `${preview.unplaced.length} match${preview.unplaced.length === 1 ? "" : "es"} could not be placed. Publish only the ${preview.scheduled.length} scheduled matches?`,
      )
    ) {
      return;
    }
    setPublishing(true);
    setGenError(null);
    try {
      const result = await api.commitSchedule(token, {
        tournamentId: selectedTournament.id,
        matches: preview.scheduled.map((match) => {
          const homeTbd = isTbdId(match.homeTeamId);
          const awayTbd = isTbdId(match.awayTeamId);
          const title =
            homeTbd || awayTbd
              ? `${match.roundLabel?.trim() || "Match"} — ${match.homeTeamName} vs ${match.awayTeamName}`
              : `${match.homeTeamName} vs ${match.awayTeamName}`;
          return {
            homeTeamId: homeTbd ? null : match.homeTeamId,
            awayTeamId: awayTbd ? null : match.awayTeamId,
            scheduledAt: match.scheduledAt,
            location: match.location?.trim() || "Ground TBD",
            venueId: match.venueId,
            matchNumber: match.matchNumber,
            roundLabel: match.roundLabel,
            format: match.format,
            title,
          };
        }),
      });
      setPublishedRun({ runId: result.runId, count: result.created });
      setNotice(`Published ${result.created} matches to the schedule.`);
      setPreview(null);
      setEditingIndex(null);
      window.dispatchEvent(new Event("acticos:data-updated"));
      setReloadKey((key) => key + 1);
    } catch (caught) {
      setGenError(caught instanceof Error ? caught.message : "Unable to publish the schedule.");
    } finally {
      setPublishing(false);
    }
  };

  const handleUndoRun = async () => {
    if (!token || !publishedRun) return;
    if (!window.confirm(`Remove all ${publishedRun.count} matches from the last generated schedule?`)) return;
    setUndoing(true);
    setGenError(null);
    try {
      const result = await api.deleteScheduleRun(token, publishedRun.runId);
      setNotice(`Removed ${result.deleted} generated matches.`);
      setPublishedRun(null);
      window.dispatchEvent(new Event("acticos:data-updated"));
      setReloadKey((key) => key + 1);
    } catch (caught) {
      setGenError(caught instanceof Error ? caught.message : "Unable to undo the generated schedule.");
    } finally {
      setUndoing(false);
    }
  };

  if (loading) {
    return (
      <div className="grid min-h-[300px] place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-ink-soft" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Management"
        title="Auto Scheduling"
        description="Pick your teams and format, generate every match including finals, review and adjust the schedule, then publish."
        icon={<CalendarClock className="h-5 w-5" />}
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

      {loadError ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {loadError}
        </div>
      ) : null}
      {notice ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {notice}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5 rounded-xl bg-surface p-1.5">
        {(
          [
            { key: "setup", label: "1. Teams & Format", icon: ListChecks },
            { key: "preview", label: "2. Generate & Publish", icon: Sparkles },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={adminFilterTabClass(tab === item.key)}
            >
              <Icon className="mr-1.5 h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === "setup" ? (
        <div className="space-y-5">
          <div className={cn(adminCardClass, "space-y-4 p-5")}>
            <div>
              <label htmlFor="sched-tournament" className={adminLabelClass}>
                Tournament
              </label>
              <select
                id="sched-tournament"
                value={selectedTournamentId}
                onChange={(event) => handleTournamentChange(event.target.value)}
                className={adminFieldClass}
              >
                {tournaments.length === 0 ? <option value="">No tournaments found</option> : null}
                {tournaments.map((tournament) => (
                  <option key={tournament.id} value={tournament.id}>
                    {tournament.name}
                  </option>
                ))}
              </select>
            </div>
            {selectedTournament ? (
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {formatDate(selectedTournament.startDate)} – {formatDate(selectedTournament.endDate)}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5">
                  <ListChecks className="h-3.5 w-3.5" />
                  Existing matches: {existingTournamentMatches}
                </span>
              </div>
            ) : null}
          </div>

          {!selectedTournament ? (
            <div className={cn(adminCardClass, "p-8 text-center text-sm text-ink-soft")}>
              Create a tournament first from Tournaments.
            </div>
          ) : (
            <>
              <div className={cn(adminCardClass, "space-y-4 p-5")}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">Teams</h2>
                    <p className="mt-1 text-xs text-ink-soft">
                      {selectedTeamCount} of {teams.length} teams selected. Teams linked to this tournament are selected
                      automatically.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        resetPreview();
                        setSelectedTeamIds(teams.map((team) => team.id));
                      }}
                      className="text-xs font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetPreview();
                        setSelectedTeamIds([]);
                      }}
                      className="text-xs font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="grid max-h-64 gap-1.5 overflow-y-auto rounded-xl border border-line p-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {teams.map((team) => (
                    <label
                      key={team.id}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-ink hover:bg-surface"
                    >
                      <input
                        type="checkbox"
                        checked={selectedTeamIds.includes(team.id)}
                        onChange={() => toggleTeam(team.id)}
                        className="h-3.5 w-3.5 rounded border-line accent-ink"
                      />
                      <span className="truncate">{team.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className={cn(adminCardClass, "space-y-5 p-5")}>
                <div>
                  <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">Match format</h2>
                  <p className="mt-1 text-xs text-ink-soft">
                    All league matches are generated automatically. Finals are added as TBD knockout matches.
                  </p>
                </div>

                <div className="grid gap-2.5 md:grid-cols-3">
                  {(
                    [
                      {
                        value: "single" as const,
                        title: "Once with every team",
                        desc: "Single round robin — each team plays every other team once.",
                      },
                      {
                        value: "double" as const,
                        title: "Multiple (home & away)",
                        desc: "Double round robin — each team plays every other team twice.",
                      },
                      {
                        value: "custom" as const,
                        title: "Custom matches per team",
                        desc: "Choose how many matches each team should play; opponents repeat if needed.",
                      },
                    ] as const
                  ).map((option) => (
                    <label
                      key={option.value}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors",
                        formatMode === option.value
                          ? "border-ink bg-accent/20 text-ink"
                          : "border-line bg-white text-ink hover:border-ink/30",
                      )}
                    >
                      <input
                        type="radio"
                        name="schedule-format"
                        checked={formatMode === option.value}
                        onChange={() => {
                          resetPreview();
                          setFormatMode(option.value);
                        }}
                        className="mt-0.5 h-4 w-4 accent-ink"
                      />
                      <span>
                        <span className="block text-sm font-semibold">{option.title}</span>
                        <span className="mt-1 block leading-relaxed text-ink-soft">{option.desc}</span>
                      </span>
                    </label>
                  ))}
                </div>

                {formatMode === "custom" ? (
                  <div className="max-w-xs">
                    <label htmlFor="custom-matches-per-team" className={adminLabelClass}>
                      Total matches a team can play
                    </label>
                    <input
                      id="custom-matches-per-team"
                      type="number"
                      min={1}
                      max={100}
                      value={matchesPerTeam}
                      onChange={(event) => {
                        resetPreview();
                        setMatchesPerTeam(event.target.value);
                      }}
                      className={adminFieldClass}
                    />
                    <p className="mt-1.5 text-[11px] text-ink-soft">
                      Every team will play about this many league matches. Repeated opponents are allowed automatically.
                    </p>
                  </div>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="sched-finals" className={adminLabelClass}>
                      Finals
                    </label>
                    <select
                      id="sched-finals"
                      value={finalsMode}
                      onChange={(event) => {
                        resetPreview();
                        setFinalsMode(event.target.value as FinalsMode);
                      }}
                      className={adminFieldClass}
                    >
                      <option value="none">No finals</option>
                      <option value="top2" disabled={selectedTeamCount < 2}>
                        Final (Top 2 teams)
                      </option>
                      <option value="top4" disabled={selectedTeamCount < 4}>
                        Semi-finals + Final (Top 4 teams)
                      </option>
                      <option value="top8" disabled={selectedTeamCount < 8}>
                        Quarter-finals + Semi-finals + Final (Top 8 teams)
                      </option>
                    </select>
                    <p className="mt-1.5 text-[11px] text-ink-soft">
                      Finals are generated as TBD matches after the league stage and included in the total count.
                    </p>
                  </div>
                  <div className="flex flex-col justify-center">
                    <label className="flex items-start gap-2.5 rounded-xl border border-line bg-white p-3 text-sm text-ink">
                      <input
                        type="checkbox"
                        checked={allowConsecutiveDays}
                        onChange={(event) => {
                          resetPreview();
                          setAllowConsecutiveDays(event.target.checked);
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-line accent-ink"
                      />
                      <span>
                        <span className="block font-medium">Allow back-to-back days</span>
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-soft">
                          Example: a team can play on Saturday and Sunday. Turn off to keep one rest day between
                          matches.
                        </span>
                      </span>
                    </label>
                  </div>
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Blackout dates are applied automatically for selected teams
                    {activeBlackoutCount > 0
                      ? ` — ${activeBlackoutCount} blackout date${activeBlackoutCount === 1 ? "" : "s"} will be avoided.`
                      : "."}
                  </span>
                </div>

                <div className="flex items-start gap-2 rounded-xl bg-surface p-3 text-xs text-ink-soft">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Grounds are optional for now. Dates and times are suggested across the tournament window and grounds
                    stay as “Ground TBD” so you can assign them later
                    {compatibleBookings.length > 0
                      ? ` (or they will use ${compatibleBookings.length} existing ground booking${compatibleBookings.length === 1 ? "" : "s"}).`
                      : "."}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-xl border border-line bg-white p-3">
                    <p className="text-[11px] text-ink-soft">Teams</p>
                    <p className="mt-0.5 font-display text-xl font-semibold text-ink">{selectedTeamCount}</p>
                  </div>
                  <div className="rounded-xl border border-line bg-white p-3">
                    <p className="text-[11px] text-ink-soft">League matches</p>
                    <p className="mt-0.5 font-display text-xl font-semibold text-ink">{leagueFixtures.length}</p>
                    <p className="mt-0.5 text-[10px] text-ink-soft">{perTeamLabel}</p>
                  </div>
                  <div className="rounded-xl border border-line bg-white p-3">
                    <p className="text-[11px] text-ink-soft">Finals</p>
                    <p className="mt-0.5 font-display text-xl font-semibold text-ink">{finalFixtures.length}</p>
                    <p className="mt-0.5 text-[10px] text-ink-soft">{finalsLabel}</p>
                  </div>
                  <div className="rounded-xl border border-ink/20 bg-accent/25 p-3">
                    <p className="text-[11px] text-ink-soft">Total matches</p>
                    <p className="mt-0.5 font-display text-xl font-semibold text-ink">{allFixtures.length}</p>
                    <p className="mt-0.5 text-[10px] text-ink-soft">Including finals</p>
                  </div>
                </div>

                {genError ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    {genError}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleGenerate()}
                    disabled={generating || allFixtures.length === 0}
                    className={buttonStyles({ size: "md", className: "justify-center" })}
                  >
                    {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                    {generating ? "Generating…" : `Generate ${allFixtures.length} matches`}
                  </button>
                  <p className="text-xs text-ink-soft">
                    Nothing is published yet. You will review and edit the schedule first.
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className={cn(adminCardClass, "space-y-4 p-5")}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">
                  {selectedTournament?.name ?? "Select a tournament"}
                </h2>
                <p className="mt-1 text-xs text-ink-soft">
                  {selectedTeamCount} teams · {formatLabel} · {finalsLabel}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setTab("setup")}
                  className={buttonStyles({ variant: "outline", size: "sm" })}
                >
                  Edit setup
                </button>
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={generating || allFixtures.length === 0 || !selectedTournament}
                  className={buttonStyles({ size: "sm" })}
                >
                  {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : preview ? <RefreshCw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {generating ? "Generating…" : preview ? "Re-generate" : "Generate schedule"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 text-xs text-ink-soft">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5">
                <ListChecks className="h-3.5 w-3.5" />
                {allFixtures.length} total matches
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5">
                <Users className="h-3.5 w-3.5" />
                {selectedTeamCount} teams
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                {activeBlackoutCount} blackout dates avoided
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5">
                <Clock className="h-3.5 w-3.5" />
                {allowConsecutiveDays ? "Back-to-back days allowed" : "Rest day between matches"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {preview?.stats.groundless === false
                  ? `${preview.stats.bookings} ground booking${preview.stats.bookings === 1 ? "" : "s"} used`
                  : "Grounds TBD — assign later"}
              </span>
            </div>

            {genError ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {genError}
              </div>
            ) : null}

            {publishedRun ? (
              <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5 text-sm text-emerald-900">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">{publishedRun.count} matches published</p>
                    <p className="text-xs text-emerald-800">
                      They are now live on the Matches page and admin Calendar.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to="/admin/calendar" className={buttonStyles({ variant: "outline", size: "sm" })}>
                    <CalendarDays className="h-4 w-4" />
                    Open calendar
                  </Link>
                  <Link to="/admin/matches" className={buttonStyles({ variant: "outline", size: "sm" })}>
                    <ListChecks className="h-4 w-4" />
                    Open matches
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleUndoRun()}
                    disabled={undoing}
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    {undoing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo2 className="h-4 w-4" />}
                    Undo batch
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {preview ? (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className={cn(adminCardClass, "p-4")}>
                  <p className="text-xs text-ink-soft">Matches scheduled</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-ink">
                    {preview.stats.scheduled}{" "}
                    <span className="text-base font-normal text-ink-soft">/ {preview.stats.fixtures}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-ink-soft">Includes league + finals</p>
                </div>
                <div className={cn(adminCardClass, "p-4")}>
                  <p className="text-xs text-ink-soft">Matches not placed</p>
                  <p
                    className={cn(
                      "mt-1 font-display text-2xl font-semibold",
                      preview.unplaced.length > 0 ? "text-amber-700" : "text-emerald-700",
                    )}
                  >
                    {preview.unplaced.length}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-soft">
                    {preview.unplaced.length > 0 ? "Check reasons below" : "Everything fits"}
                  </p>
                </div>
                <div className={cn(adminCardClass, "p-4")}>
                  <p className="text-xs text-ink-soft">Grounds</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-ink">
                    {preview.stats.groundless ? "TBD" : preview.stats.bookings}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-soft">
                    {preview.stats.groundless ? "Assign later or edit before publishing" : "From saved ground bookings"}
                  </p>
                </div>
              </div>

              {preview.unplaced.length > 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                    <AlertCircle className="h-4 w-4" />
                    {preview.unplaced.length} match{preview.unplaced.length === 1 ? "" : "es"} could not be placed
                  </p>
                  <div className="mt-3 space-y-2">
                    {preview.unplaced.map((item, index) => (
                      <div
                        key={`${item.homeTeamId}-${item.awayTeamId}-${index}`}
                        className="rounded-lg bg-white/70 px-3 py-2 text-xs"
                      >
                        <p className="font-semibold text-amber-950">
                          {item.homeTeamName} vs {item.awayTeamName}
                        </p>
                        <p className="mt-0.5 text-amber-900/80">{item.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : preview.scheduled.length > 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" />
                  All {preview.scheduled.length} matches placed without conflicts. Review and edit anything below before
                  publishing.
                </div>
              ) : null}

              {preview.scheduled.length > 0 ? (
                <div className={cn(adminCardClass, "p-5")}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">Schedule preview</h2>
                      <p className="mt-1 text-xs text-ink-soft">
                        Review the full schedule, adjust date/time/ground if needed, then publish. Nothing is live until
                        you click publish.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex rounded-full bg-surface p-1">
                        {(
                          [
                            ["date", "By date"],
                            ["team", "Team-wise"],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setPreviewView(key)}
                            className={cn(
                              "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                              previewView === key ? "bg-ink text-white shadow-sm" : "text-ink-soft hover:text-ink",
                            )}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handlePublish()}
                        disabled={publishing || preview.scheduled.length === 0}
                        className={buttonStyles({ size: "sm" })}
                      >
                        {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                        Publish {preview.scheduled.length} matches
                      </button>
                    </div>
                  </div>

                  {previewView === "date" ? (
                    <div className="mt-5 space-y-5">
                      {previewByDate.map(([date, dayItems]) => (
                        <div key={date}>
                          <div className="mb-2 flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                              <CalendarDays className="h-3.5 w-3.5 text-ink-soft" />
                              {formatScheduleDateTime(date)}
                            </span>
                            <span className="text-[11px] text-ink-soft">
                              · {dayItems.length} match{dayItems.length === 1 ? "" : "es"}
                            </span>
                          </div>
                          <div className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                            {dayItems.map(({ match, index }) => {
                              if (editingIndex === index) {
                                return (
                                  <div
                                    key={`${index}-${match.matchNumber}`}
                                    className="grid gap-2 bg-surface/60 px-3 py-3 text-xs sm:grid-cols-[150px_110px_1fr_auto] sm:items-center"
                                  >
                                    <input
                                      type="date"
                                      value={editDraft.date}
                                      onChange={(event) =>
                                        setEditDraft((current) => ({ ...current, date: event.target.value }))
                                      }
                                      aria-label="Match date"
                                      className={adminFieldClass}
                                    />
                                    <input
                                      type="time"
                                      value={editDraft.time}
                                      onChange={(event) =>
                                        setEditDraft((current) => ({ ...current, time: event.target.value }))
                                      }
                                      aria-label="Match time"
                                      className={adminFieldClass}
                                    />
                                    <input
                                      value={editDraft.location}
                                      onChange={(event) =>
                                        setEditDraft((current) => ({ ...current, location: event.target.value }))
                                      }
                                      placeholder="Ground / venue"
                                      aria-label="Ground or venue"
                                      className={adminFieldClass}
                                    />
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => saveEdit(index)}
                                        className={buttonStyles({ size: "sm", className: "h-9 px-3" })}
                                      >
                                        Save
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingIndex(null)}
                                        className={buttonStyles({ variant: "outline", size: "sm", className: "h-9 px-3" })}
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                );
                              }
                              return (
                                <div
                                  key={`${index}-${match.matchNumber}`}
                                  className="grid gap-2 px-3 py-2.5 text-xs sm:grid-cols-[96px_1fr_1fr_auto_auto] sm:items-center"
                                >
                                  <span className="font-semibold text-ink tabular-nums">
                                    {match.time} – {match.endTime}
                                  </span>
                                  <span className="font-semibold text-ink">
                                    {match.homeTeamName}{" "}
                                    <span className="font-normal text-ink-soft">vs</span> {match.awayTeamName}
                                  </span>
                                  <span className="flex items-center gap-1 text-ink-soft">
                                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                                    {match.location?.trim() || "Ground TBD"}
                                  </span>
                                  <span className="text-[11px] text-ink-soft">
                                    {match.matchNumber}
                                    {match.roundLabel ? ` · ${match.roundLabel}` : ""}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => startEditing(index, match)}
                                    aria-label={`Edit match ${match.matchNumber}`}
                                    className="grid h-8 w-8 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface-strong hover:text-ink"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-ink-soft">
                          Every team&apos;s complete schedule. Finals with TBD teams are listed separately below.
                        </p>
                        <select
                          value={teamFilterView}
                          onChange={(event) => setTeamFilterView(event.target.value)}
                          aria-label="Filter team schedule"
                          className={cn(adminFieldClass, "w-full sm:w-64")}
                        >
                          <option value="all">All teams</option>
                          {teamSchedules.map((item) => (
                            <option key={item.teamId} value={item.teamId}>
                              {item.teamName}
                            </option>
                          ))}
                        </select>
                      </div>

                      {filteredTeamSchedules.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-ink-soft">
                          No team-wise schedule entries for this filter.
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-line">
                          <table className="w-full min-w-[720px] text-left text-xs">
                            <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                              <tr>
                                <th className="px-4 py-2.5">Team</th>
                                <th className="px-4 py-2.5">Opponent</th>
                                <th className="px-4 py-2.5">Match #</th>
                                <th className="px-4 py-2.5">Date &amp; time</th>
                                <th className="px-4 py-2.5">Ground</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                              {filteredTeamSchedules.flatMap((section) =>
                                section.rows.map((row, rowIndex) => (
                                  <tr key={`${section.teamId}-${row.matchNumber}-${row.date}-${rowIndex}`} className="hover:bg-surface/50">
                                    <td className="px-4 py-2.5 font-semibold text-ink">{section.teamName}</td>
                                    <td className="px-4 py-2.5 text-ink">{row.opponent}</td>
                                    <td className="px-4 py-2.5 text-ink-soft tabular-nums">
                                      {row.matchNumber.replace(/^M/i, "")}
                                    </td>
                                    <td className="px-4 py-2.5 text-ink whitespace-nowrap">
                                      {formatScheduleDateTime(row.date, row.time)}
                                    </td>
                                    <td className="px-4 py-2.5 text-ink-soft">{row.ground}</td>
                                  </tr>
                                )),
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {finalMatches.length > 0 ? (
                        <div>
                          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                            Finals (teams to be decided)
                          </h3>
                          <div className="overflow-x-auto rounded-xl border border-line">
                            <table className="w-full min-w-[640px] text-left text-xs">
                              <thead className="bg-surface text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
                                <tr>
                                  <th className="px-4 py-2.5">Round</th>
                                  <th className="px-4 py-2.5">Match #</th>
                                  <th className="px-4 py-2.5">Teams</th>
                                  <th className="px-4 py-2.5">Date &amp; time</th>
                                  <th className="px-4 py-2.5">Ground</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-line">
                                {finalMatches.map((match, index) => (
                                  <tr key={`final-${match.matchNumber}-${index}`}>
                                    <td className="px-4 py-2.5 font-semibold text-ink">
                                      {match.roundLabel ?? "Final"}
                                    </td>
                                    <td className="px-4 py-2.5 text-ink-soft tabular-nums">
                                      {match.matchNumber.replace(/^M/i, "")}
                                    </td>
                                    <td className="px-4 py-2.5 text-ink">
                                      {match.homeTeamName} vs {match.awayTeamName}
                                    </td>
                                    <td className="px-4 py-2.5 text-ink whitespace-nowrap">
                                      {formatScheduleDateTime(match.date, match.time)}
                                    </td>
                                    <td className="px-4 py-2.5 text-ink-soft">
                                      {match.location?.trim() || "Ground TBD"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ) : null}

                      <p className="text-[11px] text-ink-soft">
                        Need to change a date, time or ground? Switch to <strong>By date</strong> and use the edit
                        button on that match.
                      </p>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          ) : (
            <div className={cn(adminCardClass, "p-8 text-center")}>
              <Sparkles className="mx-auto h-8 w-8 text-ink-soft/50" />
              <p className="mt-3 text-sm font-medium text-ink">Ready when you are</p>
              <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-ink-soft">
                Choose your teams and format in step 1, then generate the full schedule including finals. The
                scheduler automatically respects team blackout dates and your back-to-back day setting. You can review
                and adjust every match before publishing.
              </p>
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={generating || allFixtures.length === 0 || !selectedTournament}
                className={buttonStyles({ size: "md", className: "mt-4 justify-center" })}
              >
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                {generating ? "Generating…" : "Generate schedule"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
