import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Ban,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  ListChecks,
  Loader2,
  MapPin,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Save,
  Shuffle,
  Sparkles,
  Trash2,
  Undo2,
  Users,
} from "lucide-react";

import {
  AdminDateInput,
  AdminPageHeader,
  adminCardClass,
  adminFieldClass,
  adminFilterTabClass,
  adminLabelClass,
  adminTextareaClass,
  adminButtonStyles as buttonStyles,
} from "@/components/admin/admin-ui";
import {
  api,
  type GroundBooking,
  type MatchSummary,
  type ScheduleFixture,
  type ScheduleFixtureInput,
  type SchedulePreviewResult,
  type Team,
  type Tournament,
  type TournamentInput,
  type Venue,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Tab = "bookings" | "fixtures" | "generate";

type BookingForm = {
  id: string | null;
  groundName: string;
  tournamentId: string;
  date: string;
  startTime: string;
  endTime: string;
  maxMatches: string;
  type: "available" | "blocked";
  notes: string;
};

const emptyBookingForm: BookingForm = {
  id: null,
  groundName: "",
  tournamentId: "",
  date: "",
  startTime: "08:00",
  endTime: "18:00",
  maxMatches: "",
  type: "available",
  notes: "",
};

type RulesForm = {
  matchDurationMinutes: string;
  slotGapMinutes: string;
  minRestDays: string;
  maxMatchesPerTeam: string;
  allowRepeatedOpponents: boolean;
};

function rulesFromTournament(tournament: Tournament | null): RulesForm {
  return {
    matchDurationMinutes: String(tournament?.matchDurationMinutes ?? 90),
    slotGapMinutes: String(tournament?.slotGapMinutes ?? 30),
    minRestDays: String(tournament?.minRestDays ?? 0),
    maxMatchesPerTeam: String(tournament?.maxMatchesPerTeam ?? 0),
    allowRepeatedOpponents: Boolean(tournament?.allowRepeatedOpponents),
  };
}

function isoDateKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function fixtureDateLabel(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return formatDate(value);
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" }).format(date);
}

function shuffle<T>(items: T[]): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function AdminAutoSchedulingPage() {
  const { token } = useAuth();
  const [tab, setTab] = useState<Tab>("bookings");

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [bookings, setBookings] = useState<GroundBooking[]>([]);
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedTournamentId, setSelectedTournamentId] = useState("");
  const selectedTournament = useMemo(
    () => tournaments.find((tournament) => tournament.id === selectedTournamentId) ?? null,
    [selectedTournamentId, tournaments],
  );
  const teamName = (id: string) => teams.find((team) => team.id === id)?.name ?? "Team";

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
      api.tournaments(),
      api.teams(),
      api.venues(),
      api.groundBookings(token),
      api.matches(),
    ])
      .then(([nextTournaments, nextTeams, nextVenues, nextBookings, nextMatches]) => {
        if (!active) return;
        setTournaments(nextTournaments);
        setTeams(nextTeams);
        setVenues(nextVenues);
        setBookings(nextBookings);
        setMatches(nextMatches);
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

  /* ------------------------------ bookings -------------------------------- */
  const [bookingForm, setBookingForm] = useState<BookingForm>(emptyBookingForm);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSaving, setBookingSaving] = useState(false);
  const [bookingDeletingId, setBookingDeletingId] = useState<string | null>(null);

  const sortedBookings = useMemo(
    () =>
      bookings
        .slice()
        .sort(
          (a, b) =>
            a.date.localeCompare(b.date) ||
            a.startTime.localeCompare(b.startTime) ||
            a.groundName.localeCompare(b.groundName),
        ),
    [bookings],
  );

  const updateBookingForm = <K extends keyof BookingForm>(key: K, value: BookingForm[K]) => {
    setBookingForm((current) => ({ ...current, [key]: value }));
  };

  const resetBookingForm = () => {
    setBookingForm({ ...emptyBookingForm, tournamentId: selectedTournamentId });
    setBookingError(null);
  };

  const refreshBookings = async () => {
    if (!token) return;
    const next = await api.groundBookings(token);
    setBookings(next);
  };

  const handleBookingSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    setBookingError(null);
    if (!bookingForm.groundName.trim()) {
      setBookingError("Enter the ground name.");
      return;
    }
    if (!bookingForm.date) {
      setBookingError("Choose a date.");
      return;
    }
    if (bookingForm.endTime <= bookingForm.startTime) {
      setBookingError("End time must be after start time.");
      return;
    }
    const matchedVenue = venues.find(
      (venue) => venue.name.trim().toLowerCase() === bookingForm.groundName.trim().toLowerCase(),
    );
    const payload = {
      groundName: bookingForm.groundName.trim(),
      venueId: matchedVenue?.id ?? null,
      tournamentId: bookingForm.tournamentId || null,
      date: bookingForm.date,
      startTime: bookingForm.startTime,
      endTime: bookingForm.endTime,
      maxMatches: bookingForm.maxMatches.trim() ? Number(bookingForm.maxMatches) : null,
      type: bookingForm.type,
      notes: bookingForm.notes.trim() || null,
    };
    setBookingSaving(true);
    try {
      if (bookingForm.id) await api.updateGroundBooking(token, bookingForm.id, payload);
      else await api.createGroundBooking(token, payload);
      await refreshBookings();
      setNotice(bookingForm.id ? "Ground booking updated." : "Ground booking added.");
      const keepTournament = bookingForm.tournamentId;
      setBookingForm({ ...emptyBookingForm, tournamentId: keepTournament });
    } catch (caught) {
      setBookingError(caught instanceof Error ? caught.message : "Unable to save the ground booking.");
    } finally {
      setBookingSaving(false);
    }
  };

  const handleEditBooking = (booking: GroundBooking) => {
    setBookingForm({
      id: booking.id,
      groundName: booking.groundName,
      tournamentId: booking.tournamentId ?? "",
      date: booking.date,
      startTime: booking.startTime,
      endTime: booking.endTime,
      maxMatches: booking.maxMatches ? String(booking.maxMatches) : "",
      type: booking.type === "blocked" ? "blocked" : "available",
      notes: booking.notes ?? "",
    });
    setBookingError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteBooking = async (booking: GroundBooking) => {
    if (!token) return;
    if (!window.confirm(`Delete booking at ${booking.groundName} on ${formatDate(booking.date)}?`)) return;
    setBookingDeletingId(booking.id);
    try {
      await api.deleteGroundBooking(token, booking.id);
      await refreshBookings();
      if (bookingForm.id === booking.id) resetBookingForm();
      setNotice("Ground booking removed.");
    } catch (caught) {
      setBookingError(caught instanceof Error ? caught.message : "Unable to delete the ground booking.");
    } finally {
      setBookingDeletingId(null);
    }
  };

  /* ------------------------------ rules ----------------------------------- */
  const [rulesForm, setRulesForm] = useState<RulesForm>(rulesFromTournament(null));
  const [rulesSaving, setRulesSaving] = useState(false);
  const [rulesNotice, setRulesNotice] = useState<string | null>(null);
  const [rulesError, setRulesError] = useState<string | null>(null);
  const [preview, setPreview] = useState<SchedulePreviewResult | null>(null);
  const [publishedRun, setPublishedRun] = useState<{ runId: string; count: number } | null>(null);

  useEffect(() => {
    setRulesForm(rulesFromTournament(selectedTournament));
    setRulesError(null);
    setRulesNotice(null);
  }, [selectedTournament]);

  const ensureRulesSaved = async (nextRules: RulesForm, successMessage?: string): Promise<boolean> => {
    if (!token || !selectedTournament) return false;
    const payload: Partial<TournamentInput> = {
      matchDurationMinutes: Number(nextRules.matchDurationMinutes) || 90,
      slotGapMinutes: Number(nextRules.slotGapMinutes) || 0,
      minRestDays: Number(nextRules.minRestDays) || 0,
      maxMatchesPerTeam: Number(nextRules.maxMatchesPerTeam) || 0,
      allowRepeatedOpponents: nextRules.allowRepeatedOpponents,
    };
    setRulesSaving(true);
    setRulesError(null);
    setRulesNotice(null);
    try {
      const updated = await api.updateTournament(token, selectedTournament.id, payload);
      setTournaments((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setRulesForm(rulesFromTournament(updated));
      if (successMessage) setRulesNotice(successMessage);
      setPreview(null);
      return true;
    } catch (caught) {
      setRulesError(caught instanceof Error ? caught.message : "Unable to save scheduling rules.");
      return false;
    } finally {
      setRulesSaving(false);
    }
  };

  const handleSaveRules = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await ensureRulesSaved(rulesForm, "Scheduling rules saved.");
  };

  /* ------------------------------ fixtures -------------------------------- */
  const [fixtures, setFixtures] = useState<ScheduleFixture[]>([]);
  const [fixturesLoading, setFixturesLoading] = useState(false);
  const [fixtureError, setFixtureError] = useState<string | null>(null);
  const [fixtureNotice, setFixtureNotice] = useState<string | null>(null);
  const [savingFixtures, setSavingFixtures] = useState(false);
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [partialCount, setPartialCount] = useState("9");
  const [manualHome, setManualHome] = useState("");
  const [manualAway, setManualAway] = useState("");
  const [manualRound, setManualRound] = useState("");

  useEffect(() => {
    if (teams.length === 0) return;
    setSelectedTeamIds((current) => {
      if (current.length > 0) return current;
      return teams.map((team) => team.id);
    });
  }, [teams]);

  useEffect(() => {
    let active = true;
    if (!token || !selectedTournamentId) {
      setFixtures([]);
      return;
    }
    setFixturesLoading(true);
    setFixtureError(null);
    setFixtureNotice(null);
    setPreview(null);
    setPublishedRun(null);
    api
      .scheduleFixtures(token, selectedTournamentId)
      .then((list) => {
        if (active) setFixtures(list);
      })
      .catch((caught) => {
        if (active) setFixtureError(caught instanceof Error ? caught.message : "Unable to load fixtures.");
      })
      .finally(() => {
        if (active) setFixturesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedTournamentId, token]);

  const toggleTeam = (teamId: string) => {
    setSelectedTeamIds((current) =>
      current.includes(teamId) ? current.filter((id) => id !== teamId) : [...current, teamId],
    );
  };

  const fixturePairKey = (a: string, b: string) => [a, b].sort().join("|");

  const buildRoundRobin = async (double: boolean) => {
    setFixtureError(null);
    setFixtureNotice(null);
    const chosen = teams.filter((team) => selectedTeamIds.includes(team.id));
    if (chosen.length < 2) {
      setFixtureError("Select at least 2 teams.");
      return;
    }
    if (double && selectedTournament && !rulesForm.allowRepeatedOpponents) {
      const nextRules = { ...rulesForm, allowRepeatedOpponents: true };
      setRulesForm(nextRules);
      const saved = await ensureRulesSaved(nextRules, "Repeated opponents enabled for double round-robin.");
      if (!saved) return;
    }
    const generated: ScheduleFixture[] = [];
    for (let i = 0; i < chosen.length; i += 1) {
      for (let j = i + 1; j < chosen.length; j += 1) {
        generated.push({
          homeTeamId: chosen[i].id,
          awayTeamId: chosen[j].id,
          roundLabel: double ? "Leg 1" : "Round Robin",
        });
        if (double) {
          generated.push({
            homeTeamId: chosen[j].id,
            awayTeamId: chosen[i].id,
            roundLabel: "Leg 2",
          });
        }
      }
    }
    setFixtures(generated);
    setFixtureNotice(`${generated.length} fixtures generated. Save them to keep this fixture list.`);
    setPreview(null);
  };

  const buildPartialFixtures = () => {
    setFixtureError(null);
    setFixtureNotice(null);
    const chosenIds = selectedTeamIds.filter((id) => teams.some((team) => team.id === id));
    if (chosenIds.length < 2) {
      setFixtureError("Select at least 2 teams.");
      return;
    }
    const count = Math.max(1, Math.floor(Number(partialCount) || 0));
    const allPairs: { homeTeamId: string; awayTeamId: string }[] = [];
    for (let i = 0; i < chosenIds.length; i += 1) {
      for (let j = i + 1; j < chosenIds.length; j += 1) {
        allPairs.push({ homeTeamId: chosenIds[i], awayTeamId: chosenIds[j] });
      }
    }
    if (count > allPairs.length) {
      setFixtureError(`Only ${allPairs.length} unique fixtures are possible with ${chosenIds.length} teams.`);
      return;
    }
    const pool = shuffle(allPairs);
    const appearances = new Map<string, number>();
    const picked: ScheduleFixture[] = [];
    while (picked.length < count && pool.length > 0) {
      let bestIndex = 0;
      let bestScore = Number.POSITIVE_INFINITY;
      for (let i = 0; i < pool.length; i += 1) {
        const pair = pool[i];
        const aCount = appearances.get(pair.homeTeamId) ?? 0;
        const bCount = appearances.get(pair.awayTeamId) ?? 0;
        const score = (aCount + bCount) * 10 + Math.abs(aCount - bCount);
        if (score < bestScore) {
          bestScore = score;
          bestIndex = i;
        }
      }
      const [chosenPair] = pool.splice(bestIndex, 1);
      picked.push({ ...chosenPair, roundLabel: "League" });
      appearances.set(chosenPair.homeTeamId, (appearances.get(chosenPair.homeTeamId) ?? 0) + 1);
      appearances.set(chosenPair.awayTeamId, (appearances.get(chosenPair.awayTeamId) ?? 0) + 1);
    }
    setFixtures(picked);
    setFixtureNotice(`${picked.length} balanced fixtures selected from ${chosenIds.length} teams.`);
    setPreview(null);
  };

  const handleAddManualFixture = () => {
    setFixtureError(null);
    setFixtureNotice(null);
    if (!manualHome || !manualAway) {
      setFixtureError("Choose both teams.");
      return;
    }
    if (manualHome === manualAway) {
      setFixtureError("Team A and Team B must be different.");
      return;
    }
    if (!rulesForm.allowRepeatedOpponents) {
      const key = fixturePairKey(manualHome, manualAway);
      const exists = fixtures.some((fixture) => fixturePairKey(fixture.homeTeamId, fixture.awayTeamId) === key);
      if (exists) {
        setFixtureError("These teams already appear in the fixture list. Enable repeated opponents to add them again.");
        return;
      }
    }
    setFixtures((current) => [
      ...current,
      {
        homeTeamId: manualHome,
        awayTeamId: manualAway,
        roundLabel: manualRound.trim() || "Custom",
      },
    ]);
    setManualHome("");
    setManualAway("");
    setManualRound("");
    setPreview(null);
  };

  const removeFixture = (index: number) => {
    setFixtures((current) => current.filter((_, i) => i !== index));
    setPreview(null);
  };

  const handleSaveFixtures = async () => {
    if (!token || !selectedTournamentId) return;
    setFixtureError(null);
    setFixtureNotice(null);
    if (fixtures.length === 0) {
      setFixtureError("Add or generate at least one fixture first.");
      return;
    }
    const payload: ScheduleFixtureInput[] = fixtures.map((fixture) => ({
      homeTeamId: fixture.homeTeamId,
      awayTeamId: fixture.awayTeamId,
      roundLabel: fixture.roundLabel ?? null,
    }));
    setSavingFixtures(true);
    try {
      const saved = await api.saveScheduleFixtures(token, selectedTournamentId, payload);
      setFixtures(saved);
      setFixtureNotice(`${saved.length} fixtures saved for ${selectedTournament?.name ?? "this tournament"}.`);
      setPreview(null);
    } catch (caught) {
      setFixtureError(caught instanceof Error ? caught.message : "Unable to save fixtures.");
    } finally {
      setSavingFixtures(false);
    }
  };

  /* ------------------------------ generate -------------------------------- */
  const compatibleBookings = useMemo(() => {
    const startKey = isoDateKey(selectedTournament?.startDate);
    const endKey = isoDateKey(selectedTournament?.endDate);
    return sortedBookings.filter((booking) => {
      if (booking.type !== "available") return false;
      if (booking.tournamentId && booking.tournamentId !== selectedTournamentId) return false;
      if (startKey && booking.date < startKey) return false;
      if (endKey && booking.date > endKey) return false;
      return true;
    });
  }, [selectedTournament, selectedTournamentId, sortedBookings]);
  const [selectedBookingIds, setSelectedBookingIds] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [undoing, setUndoing] = useState(false);

  useEffect(() => {
    setSelectedBookingIds(compatibleBookings.map((booking) => booking.id));
    setPreview(null);
  }, [compatibleBookings]);

  const tournamentMatchCount = useMemo(
    () => matches.filter((match) => match.tournamentId === selectedTournamentId && match.entryType === "match").length,
    [matches, selectedTournamentId],
  );

  const toggleBookingSelection = (id: string) => {
    setSelectedBookingIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const handleGenerate = async () => {
    if (!token || !selectedTournament) return;
    setGenError(null);
    setNotice(null);
    setPublishedRun(null);
    if (fixtures.length === 0) {
      setGenError("Add fixtures in the Fixtures & Rules tab before generating a schedule.");
      setTab("fixtures");
      return;
    }
    if (selectedBookingIds.length === 0) {
      setGenError("Select at least one available ground booking for this tournament.");
      return;
    }
    setGenerating(true);
    try {
      const result = await api.generateSchedule(token, {
        tournamentId: selectedTournament.id,
        fixtures: fixtures.map((fixture) => ({
          homeTeamId: fixture.homeTeamId,
          awayTeamId: fixture.awayTeamId,
          roundLabel: fixture.roundLabel ?? null,
        })),
        bookingIds: selectedBookingIds,
      });
      setPreview(result);
    } catch (caught) {
      setGenError(caught instanceof Error ? caught.message : "Unable to generate the schedule.");
    } finally {
      setGenerating(false);
    }
  };

  const handlePublish = async () => {
    if (!token || !selectedTournament || !preview || preview.scheduled.length === 0) return;
    if (
      preview.unplaced.length > 0 &&
      !window.confirm(
        `${preview.unplaced.length} fixture${preview.unplaced.length === 1 ? "" : "s"} could not be placed. Publish only the ${preview.scheduled.length} scheduled matches?`,
      )
    ) {
      return;
    }
    setPublishing(true);
    setGenError(null);
    try {
      const result = await api.commitSchedule(token, {
        tournamentId: selectedTournament.id,
        matches: preview.scheduled.map((match) => ({
          homeTeamId: match.homeTeamId,
          awayTeamId: match.awayTeamId,
          scheduledAt: match.scheduledAt,
          location: match.location,
          venueId: match.venueId,
          matchNumber: match.matchNumber,
          roundLabel: match.roundLabel,
          format: match.format,
          title: `${match.homeTeamName} vs ${match.awayTeamName}`,
        })),
      });
      setPublishedRun({ runId: result.runId, count: result.created });
      setNotice(`Published ${result.created} matches to the schedule.`);
      setPreview(null);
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

  const previewByDate = useMemo(() => {
    const groups = new Map<string, SchedulePreviewResult["scheduled"]>();
    for (const match of preview?.scheduled ?? []) {
      const list = groups.get(match.date) ?? [];
      list.push(match);
      groups.set(match.date, list);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [preview]);

  /* ------------------------------- render --------------------------------- */
  if (loading) {
    return (
      <div className="grid min-h-[300px] place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-ink-soft" />
      </div>
    );
  }

  const selectedTeamCount = selectedTeamIds.filter((id) => teams.some((team) => team.id === id)).length;
  const fixturesTeamSummary = new Map<string, number>();
  for (const fixture of fixtures) {
    fixturesTeamSummary.set(fixture.homeTeamId, (fixturesTeamSummary.get(fixture.homeTeamId) ?? 0) + 1);
    fixturesTeamSummary.set(fixture.awayTeamId, (fixturesTeamSummary.get(fixture.awayTeamId) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Management"
        title="Auto Scheduling"
        description="Add ground bookings, prepare tournament fixtures and rules, then generate and publish a conflict-free schedule."
        icon={<CalendarClock className="h-5 w-5" />}
        actions={
          <button type="button" onClick={() => setReloadKey((key) => key + 1)} className={buttonStyles({ variant: "outline", size: "sm" })}>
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
            { key: "bookings", label: "1. Ground Bookings", icon: MapPin },
            { key: "fixtures", label: "2. Fixtures & Rules", icon: ListChecks },
            { key: "generate", label: "3. Generate Schedule", icon: Sparkles },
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

      {/* Tab 1: Ground Bookings */}
      {tab === "bookings" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleBookingSubmit} className={cn(adminCardClass, "space-y-4 p-5 lg:col-span-4")}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">
                  {bookingForm.id ? "Edit ground booking" : "Add ground booking"}
                </h2>
                <p className="mt-1 text-xs text-ink-soft">Bookings become slots for the scheduler.</p>
              </div>
              {bookingForm.id ? (
                <button type="button" onClick={resetBookingForm} className="text-xs font-medium text-ink-soft underline-offset-2 hover:underline">
                  Cancel edit
                </button>
              ) : null}
            </div>

            {bookingError ? (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {bookingError}
              </div>
            ) : null}

            <div>
              <label htmlFor="booking-ground" className={adminLabelClass}>Ground name</label>
              <input
                id="booking-ground"
                list="venue-names"
                value={bookingForm.groundName}
                onChange={(event) => updateBookingForm("groundName", event.target.value)}
                placeholder="e.g. Wankhede Stadium"
                className={adminFieldClass}
                required
              />
              <datalist id="venue-names">
                {venues.map((venue) => (
                  <option key={venue.id} value={venue.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="booking-tournament" className={adminLabelClass}>Tournament (optional)</label>
              <select
                id="booking-tournament"
                value={bookingForm.tournamentId}
                onChange={(event) => updateBookingForm("tournamentId", event.target.value)}
                className={adminFieldClass}
              >
                <option value="">Open pool (any tournament)</option>
                {tournaments.map((tournament) => (
                  <option key={tournament.id} value={tournament.id}>{tournament.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className={adminLabelClass}>Date</label>
              <AdminDateInput
                value={bookingForm.date}
                onChange={(value) => updateBookingForm("date", value)}
                placeholder="Select booking date"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="booking-start" className={adminLabelClass}>Start time</label>
                <input
                  id="booking-start"
                  type="time"
                  value={bookingForm.startTime}
                  onChange={(event) => updateBookingForm("startTime", event.target.value)}
                  className={adminFieldClass}
                  required
                />
              </div>
              <div>
                <label htmlFor="booking-end" className={adminLabelClass}>End time</label>
                <input
                  id="booking-end"
                  type="time"
                  value={bookingForm.endTime}
                  onChange={(event) => updateBookingForm("endTime", event.target.value)}
                  className={adminFieldClass}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="booking-type" className={adminLabelClass}>Booking type</label>
                <select
                  id="booking-type"
                  value={bookingForm.type}
                  onChange={(event) => updateBookingForm("type", event.target.value as BookingForm["type"])}
                  className={adminFieldClass}
                >
                  <option value="available">Available</option>
                  <option value="blocked">Blocked / unavailable</option>
                </select>
              </div>
              <div>
                <label htmlFor="booking-max" className={adminLabelClass}>Max matches</label>
                <input
                  id="booking-max"
                  type="number"
                  min={0}
                  max={50}
                  value={bookingForm.maxMatches}
                  onChange={(event) => updateBookingForm("maxMatches", event.target.value)}
                  placeholder="Auto"
                  className={adminFieldClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="booking-notes" className={adminLabelClass}>Notes</label>
              <textarea
                id="booking-notes"
                rows={2}
                value={bookingForm.notes}
                onChange={(event) => updateBookingForm("notes", event.target.value)}
                placeholder="Pitch details, contact person, booking note…"
                className={adminTextareaClass}
              />
            </div>

            <button type="submit" disabled={bookingSaving} className={buttonStyles({ size: "sm", className: "w-full justify-center" })}>
              {bookingSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : bookingForm.id ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {bookingForm.id ? "Update booking" : "Add booking"}
            </button>
          </form>

          <div className="space-y-4 lg:col-span-8">
            <div className={cn(adminCardClass, "p-5")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">All ground bookings</h2>
                  <p className="mt-1 text-xs text-ink-soft">
                    {sortedBookings.length} booking{sortedBookings.length === 1 ? "" : "s"} · different grounds can host different tournaments on the same day
                  </p>
                </div>
              </div>

              {sortedBookings.length === 0 ? (
                <div className="mt-6 rounded-xl border border-dashed border-line p-8 text-center">
                  <MapPin className="mx-auto h-7 w-7 text-ink-soft/60" />
                  <p className="mt-3 text-sm font-medium text-ink">No ground bookings yet</p>
                  <p className="mt-1 text-xs text-ink-soft">Add your first booking to create slots for auto scheduling.</p>
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {sortedBookings.map((booking) => (
                    <div
                      key={booking.id}
                      className={cn(
                        "flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between",
                        booking.type === "blocked" ? "border-rose-200 bg-rose-50/50" : "border-line bg-surface/60",
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-ink">{booking.groundName}</p>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                              booking.type === "blocked"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-emerald-100 text-emerald-700",
                            )}
                          >
                            {booking.type === "blocked" ? <Ban className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                            {booking.type === "blocked" ? "Blocked" : "Available"}
                          </span>
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-soft">
                          <span className="inline-flex items-center gap-1 font-medium text-ink">
                            <CalendarDays className="h-3.5 w-3.5" />
                            {formatDate(booking.date)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {booking.startTime} – {booking.endTime}
                          </span>
                          <span>· {booking.tournamentName ?? "Open pool"}</span>
                          {booking.maxMatches ? <span>· max {booking.maxMatches} matches</span> : null}
                        </p>
                        {booking.notes ? <p className="mt-1.5 text-xs text-ink-soft">{booking.notes}</p> : null}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditBooking(booking)}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-white text-ink-soft transition-colors hover:text-ink"
                          aria-label={`Edit booking at ${booking.groundName}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBooking(booking)}
                          disabled={bookingDeletingId === booking.id}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-white text-ink-soft transition-colors hover:border-red-200 hover:text-red-600"
                          aria-label={`Delete booking at ${booking.groundName}`}
                        >
                          {bookingDeletingId === booking.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 2: Fixtures & Rules */}
      {tab === "fixtures" ? (
        <div className="space-y-5">
          <div className={cn(adminCardClass, "p-5")}>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label htmlFor="sched-tournament" className={adminLabelClass}>Tournament</label>
                <select
                  id="sched-tournament"
                  value={selectedTournamentId}
                  onChange={(event) => setSelectedTournamentId(event.target.value)}
                  className={adminFieldClass}
                >
                  {tournaments.length === 0 ? <option value="">No tournaments found</option> : null}
                  {tournaments.map((tournament) => (
                    <option key={tournament.id} value={tournament.id}>{tournament.name}</option>
                  ))}
                </select>
              </div>
              {selectedTournament ? (
                <div className="sm:col-span-2 flex flex-wrap items-center gap-2 self-end text-xs text-ink-soft">
                  <span className="rounded-lg border border-line bg-surface px-2.5 py-1.5">
                    Dates: {formatDate(selectedTournament.startDate)} – {formatDate(selectedTournament.endDate)}
                  </span>
                  <span className="rounded-lg border border-line bg-surface px-2.5 py-1.5">
                    Existing matches: {tournamentMatchCount}
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          {!selectedTournament ? (
            <div className={cn(adminCardClass, "p-8 text-center text-sm text-ink-soft")}>
              Create a tournament first from Tournaments.
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-4">
                <form onSubmit={handleSaveRules} className={cn(adminCardClass, "space-y-4 p-5")}>
                  <div>
                    <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">Tournament scheduling rules</h2>
                    <p className="mt-1 text-xs text-ink-soft">Applied every time the generator runs for this tournament.</p>
                  </div>
                  {rulesError ? (
                    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {rulesError}
                    </div>
                  ) : null}
                  {rulesNotice ? (
                    <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {rulesNotice}
                    </div>
                  ) : null}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="rule-duration" className={adminLabelClass}>Match duration (min)</label>
                      <input
                        id="rule-duration"
                        type="number"
                        min={15}
                        max={600}
                        value={rulesForm.matchDurationMinutes}
                        onChange={(event) => setRulesForm((current) => ({ ...current, matchDurationMinutes: event.target.value }))}
                        className={adminFieldClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="rule-gap" className={adminLabelClass}>Gap at ground (min)</label>
                      <input
                        id="rule-gap"
                        type="number"
                        min={0}
                        max={300}
                        value={rulesForm.slotGapMinutes}
                        onChange={(event) => setRulesForm((current) => ({ ...current, slotGapMinutes: event.target.value }))}
                        className={adminFieldClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="rule-rest" className={adminLabelClass}>Min rest days</label>
                      <input
                        id="rule-rest"
                        type="number"
                        min={0}
                        max={30}
                        value={rulesForm.minRestDays}
                        onChange={(event) => setRulesForm((current) => ({ ...current, minRestDays: event.target.value }))}
                        className={adminFieldClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="rule-max" className={adminLabelClass}>Max matches / team</label>
                      <input
                        id="rule-max"
                        type="number"
                        min={0}
                        max={100}
                        value={rulesForm.maxMatchesPerTeam}
                        onChange={(event) => setRulesForm((current) => ({ ...current, maxMatchesPerTeam: event.target.value }))}
                        className={adminFieldClass}
                      />
                    </div>
                  </div>
                  <label className="flex items-start gap-2.5 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={rulesForm.allowRepeatedOpponents}
                      onChange={(event) =>
                        setRulesForm((current) => ({ ...current, allowRepeatedOpponents: event.target.checked }))
                      }
                      className="mt-0.5 h-4 w-4 rounded border-line accent-ink"
                    />
                    <span>
                      <span className="block font-medium">Allow repeated opponents</span>
                      <span className="mt-0.5 block text-[11px] text-ink-soft">
                        Needed for double round-robin or rematches.
                      </span>
                    </span>
                  </label>
                  <p className="rounded-lg bg-surface p-2.5 text-[11px] leading-relaxed text-ink-soft">
                    Always enforced: max 1 match per team per calendar day across all tournaments, no ground switching on
                    the same day, team blackout dates, and ground slot gaps.
                  </p>
                  <button type="submit" disabled={rulesSaving} className={buttonStyles({ variant: "outline", size: "sm", className: "w-full justify-center" })}>
                    {rulesSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Save rules
                  </button>
                </form>
              </div>

              <div className="space-y-5 lg:col-span-8">
                <div className={cn(adminCardClass, "space-y-4 p-5")}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">Teams & fixture generator</h2>
                      <p className="mt-1 text-xs text-ink-soft">
                        {selectedTeamCount} of {teams.length} teams selected. Fixture lists do not need to include every team.
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTeamIds(teams.map((team) => team.id))}
                        className="text-xs font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline"
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedTeamIds([])}
                        className="text-xs font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="grid max-h-44 gap-1.5 overflow-y-auto rounded-xl border border-line p-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {teams.map((team) => (
                      <label key={team.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-ink hover:bg-surface">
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

                  {fixtureError ? (
                    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {fixtureError}
                    </div>
                  ) : null}
                  {fixtureNotice ? (
                    <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {fixtureNotice}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => void buildRoundRobin(false)} className={buttonStyles({ variant: "outline", size: "sm" })}>
                      <Shuffle className="h-4 w-4" />
                      Round robin (once)
                    </button>
                    <button type="button" onClick={() => void buildRoundRobin(true)} className={buttonStyles({ variant: "outline", size: "sm" })}>
                      <Shuffle className="h-4 w-4" />
                      Double round robin
                    </button>
                    <div className="flex items-center gap-1.5 rounded-lg border border-line bg-white p-1">
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={partialCount}
                        onChange={(event) => setPartialCount(event.target.value)}
                        aria-label="Number of partial fixtures"
                        className="h-7 w-16 rounded-md border-0 bg-surface px-2 text-xs outline-none"
                      />
                      <button type="button" onClick={buildPartialFixtures} className={buttonStyles({ variant: "outline", size: "sm", className: "h-7 px-2.5 text-xs" })}>
                        Auto-pick fixtures
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 rounded-xl border border-line bg-surface/60 p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
                    <select value={manualHome} onChange={(event) => setManualHome(event.target.value)} aria-label="Manual fixture Team A" className={adminFieldClass}>
                      <option value="">Team A</option>
                      {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                    </select>
                    <select value={manualAway} onChange={(event) => setManualAway(event.target.value)} aria-label="Manual fixture Team B" className={adminFieldClass}>
                      <option value="">Team B</option>
                      {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
                    </select>
                    <input
                      value={manualRound}
                      onChange={(event) => setManualRound(event.target.value)}
                      placeholder="Round (optional)"
                      className={cn(adminFieldClass, "sm:w-32")}
                    />
                    <button type="button" onClick={handleAddManualFixture} className={buttonStyles({ variant: "outline", size: "sm" })}>
                      <Plus className="h-4 w-4" />
                      Add
                    </button>
                  </div>
                </div>

                <div className={cn(adminCardClass, "p-5")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">
                        Fixture list <span className="text-ink-soft">({fixtures.length})</span>
                      </h2>
                      <p className="mt-1 text-xs text-ink-soft">
                        Save this list to reuse it later. Generating uses the current list even if unsaved.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (fixtures.length === 0 || window.confirm("Clear all fixtures from this list?")) {
                            setFixtures([]);
                            setPreview(null);
                          }
                        }}
                        disabled={fixtures.length === 0}
                        className={buttonStyles({ variant: "outline", size: "sm" })}
                      >
                        <Trash2 className="h-4 w-4" />
                        Clear
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSaveFixtures()}
                        disabled={savingFixtures || fixtures.length === 0}
                        className={buttonStyles({ size: "sm" })}
                      >
                        {savingFixtures ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        Save fixtures
                      </button>
                    </div>
                  </div>

                  {fixturesLoading ? (
                    <div className="grid place-items-center p-8">
                      <Loader2 className="h-5 w-5 animate-spin text-ink-soft" />
                    </div>
                  ) : fixtures.length === 0 ? (
                    <div className="mt-5 rounded-xl border border-dashed border-line p-8 text-center">
                      <ListChecks className="mx-auto h-7 w-7 text-ink-soft/60" />
                      <p className="mt-3 text-sm font-medium">No fixtures yet</p>
                      <p className="mt-1 text-xs text-ink-soft">Generate round-robin, auto-pick partial fixtures, or add manually.</p>
                    </div>
                  ) : (
                    <>
                      <div className="mt-4 max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
                        {fixtures.map((fixture, index) => (
                          <div
                            key={`${fixture.homeTeamId}-${fixture.awayTeamId}-${index}`}
                            className="flex items-center gap-3 rounded-lg border border-line bg-white px-3 py-2"
                          >
                            <span className="w-7 shrink-0 text-[11px] font-semibold text-ink-soft tabular-nums">
                              {index + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-ink">
                                {teamName(fixture.homeTeamId)} <span className="font-normal text-ink-soft">vs</span>{" "}
                                {teamName(fixture.awayTeamId)}
                              </p>
                              {fixture.roundLabel ? (
                                <p className="text-[10px] text-ink-soft">{fixture.roundLabel}</p>
                              ) : null}
                            </div>
                            <button
                              type="button"
                              onClick={() => removeFixture(index)}
                              className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-ink-soft transition-colors hover:bg-red-50 hover:text-red-600"
                              aria-label="Remove fixture"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                        {[...fixturesTeamSummary.entries()]
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 8)
                          .map(([teamId, count]) => (
                            <span key={teamId} className="rounded-md bg-surface px-2 py-1 text-[11px] text-ink-soft">
                              {teamName(teamId)}: <strong className="text-ink">{count}</strong>
                            </span>
                          ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Tab 3: Generate Schedule */}
      {tab === "generate" ? (
        <div className="space-y-5">
          <div className={cn(adminCardClass, "space-y-4 p-5")}>
            <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
              <div className="lg:col-span-5">
                <label htmlFor="gen-tournament" className={adminLabelClass}>Tournament</label>
                <select
                  id="gen-tournament"
                  value={selectedTournamentId}
                  onChange={(event) => setSelectedTournamentId(event.target.value)}
                  className={adminFieldClass}
                >
                  {tournaments.length === 0 ? <option value="">No tournaments found</option> : null}
                  {tournaments.map((tournament) => (
                    <option key={tournament.id} value={tournament.id}>{tournament.name}</option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-7 flex flex-wrap gap-2 lg:justify-end">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink-soft">
                  <ListChecks className="h-3.5 w-3.5" />
                  {fixtures.length} fixture{fixtures.length === 1 ? "" : "s"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink-soft">
                  <Users className="h-3.5 w-3.5" />
                  max 1 match / team / day
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink-soft">
                  <Clock className="h-3.5 w-3.5" />
                  {rulesForm.matchDurationMinutes}m match · {rulesForm.slotGapMinutes}m gap
                </span>
              </div>
            </div>

            {selectedTournament ? (
              <div className="grid gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <div className="flex items-center justify-between gap-2">
                    <p className={adminLabelClass}>Ground bookings to use</p>
                    <button
                      type="button"
                      onClick={() => setSelectedBookingIds(compatibleBookings.map((booking) => booking.id))}
                      className="text-[11px] font-medium text-ink-soft underline-offset-2 hover:text-ink hover:underline"
                    >
                      Select all
                    </button>
                  </div>
                  {compatibleBookings.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-line p-4 text-xs text-ink-soft">
                      No available bookings for this tournament.{" "}
                      <button type="button" onClick={() => setTab("bookings")} className="font-semibold text-ink underline">
                        Add ground bookings
                      </button>
                    </div>
                  ) : (
                    <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-line p-2">
                      {compatibleBookings.map((booking) => (
                        <label key={booking.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs hover:bg-surface">
                          <input
                            type="checkbox"
                            checked={selectedBookingIds.includes(booking.id)}
                            onChange={() => toggleBookingSelection(booking.id)}
                            className="h-3.5 w-3.5 rounded border-line accent-ink"
                          />
                          <span className="font-medium text-ink">{booking.groundName}</span>
                          <span className="text-ink-soft">
                            {formatDate(booking.date)} · {booking.startTime}–{booking.endTime}
                          </span>
                          {booking.tournamentName ? <span className="ml-auto text-[10px] text-ink-soft">{booking.tournamentName}</span> : null}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                <div className="lg:col-span-5 flex flex-col justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void handleGenerate()}
                    disabled={generating || fixtures.length === 0}
                    className={buttonStyles({ size: "md", className: "w-full justify-center" })}
                  >
                    {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                    {generating ? "Generating…" : "Start / Generate Schedule"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("fixtures")}
                    className={buttonStyles({ variant: "outline", size: "sm", className: "w-full justify-center" })}
                  >
                    Edit fixtures & rules
                  </button>
                </div>
              </div>
            ) : null}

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
                    <p className="text-xs text-emerald-800">They are now live on the Matches page and admin Calendar.</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href="/admin/calendar" className={buttonStyles({ variant: "outline", size: "sm" })}>
                    <CalendarDays className="h-4 w-4" />
                    Open calendar
                  </a>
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
                  <p className="text-xs text-ink-soft">Fixtures scheduled</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-ink">
                    {preview.stats.scheduled} <span className="text-base font-normal text-ink-soft">/ {preview.stats.fixtures}</span>
                  </p>
                </div>
                <div className={cn(adminCardClass, "p-4")}>
                  <p className="text-xs text-ink-soft">Available ground slots</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-ink">{preview.stats.slots}</p>
                  <p className="text-[11px] text-ink-soft">from {preview.stats.bookings} booking{preview.stats.bookings === 1 ? "" : "s"}</p>
                </div>
                <div className={cn(adminCardClass, "p-4")}>
                  <p className="text-xs text-ink-soft">Unplaced fixtures</p>
                  <p className={cn("mt-1 font-display text-2xl font-semibold", preview.unplaced.length > 0 ? "text-amber-700" : "text-emerald-700")}>
                    {preview.unplaced.length}
                  </p>
                </div>
              </div>

              {preview.unplaced.length > 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                    <AlertCircle className="h-4 w-4" />
                    {preview.unplaced.length} fixture{preview.unplaced.length === 1 ? "" : "s"} could not be placed
                  </p>
                  <div className="mt-3 space-y-2">
                    {preview.unplaced.map((item, index) => (
                      <div key={`${item.homeTeamId}-${item.awayTeamId}-${index}`} className="rounded-lg bg-white/70 px-3 py-2 text-xs">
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
                  All {preview.scheduled.length} fixtures fit without any rule conflicts.
                </div>
              ) : null}

              {preview.scheduled.length > 0 ? (
                <div className={cn(adminCardClass, "p-5")}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-semibold tracking-[-0.02em]">Schedule preview</h2>
                      <p className="mt-1 text-xs text-ink-soft">Review before publishing. Publishing saves all matches together.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleGenerate()}
                        disabled={generating}
                        className={buttonStyles({ variant: "outline", size: "sm" })}
                      >
                        {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                        Re-generate
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePublish()}
                        disabled={publishing}
                        className={buttonStyles({ size: "sm" })}
                      >
                        {publishing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                        Publish {preview.scheduled.length} matches
                      </button>
                    </div>
                  </div>

                  <div className="mt-5 space-y-5">
                    {previewByDate.map(([date, dayMatches]) => (
                      <div key={date}>
                        <div className="mb-2 flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                            <CalendarDays className="h-3.5 w-3.5 text-ink-soft" />
                            {fixtureDateLabel(date)}
                          </span>
                          <span className="text-[11px] text-ink-soft">· {dayMatches.length} match{dayMatches.length === 1 ? "" : "es"}</span>
                        </div>
                        <div className="overflow-hidden rounded-xl border border-line">
                          {dayMatches.map((match, index) => (
                            <div
                              key={`${match.scheduledAt}-${match.homeTeamId}-${match.awayTeamId}-${index}`}
                              className={cn(
                                "grid gap-2 px-3 py-2.5 text-xs sm:grid-cols-[90px_1fr_1fr_auto] sm:items-center",
                                index > 0 && "border-t border-line",
                              )}
                            >
                              <span className="font-semibold text-ink tabular-nums">{match.time} – {match.endTime}</span>
                              <span className="font-semibold text-ink">
                                {match.homeTeamName} <span className="font-normal text-ink-soft">vs</span> {match.awayTeamName}
                              </span>
                              <span className="flex items-center gap-1 text-ink-soft">
                                <MapPin className="h-3.5 w-3.5" />
                                {match.location}
                              </span>
                              <span className="text-[11px] text-ink-soft">
                                {match.matchNumber}
                                {match.roundLabel ? ` · ${match.roundLabel}` : ""}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className={cn(adminCardClass, "p-8 text-center")}>
              <Sparkles className="mx-auto h-8 w-8 text-ink-soft/50" />
              <p className="mt-3 text-sm font-medium text-ink">Ready when you are</p>
              <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-ink-soft">
                Select a tournament and its ground bookings above, then click Generate. The scheduler respects team
                blackouts, one match per team per day, no ground switching, repeated-opponent settings, max matches per
                team, ground gaps and existing matches from other tournaments.
              </p>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
