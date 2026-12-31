import { cloudinaryAssetUrl } from "@/lib/cloudinary";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CalendarDays,
  CalendarOff,
  Download,
  FilterX,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Trophy,
  Upload,
  Youtube,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import {
  AdminDateInput,
  AdminModal,
  AdminMonthInput,
  AdminPageHeader,
  adminButtonStyles as buttonStyles,
  adminCardClass,
  adminFieldClass,
  adminFilterTabClass,
  adminLabelClass,
  adminSearchClass,
  adminSelectPillClass,
  adminTextareaClass,
} from "@/components/admin/admin-ui";
import { MatchImportModal } from "@/components/admin/match-import-modal";
import { api, type BlackoutDate, type MatchInput, type MatchSummary, type Team, type Tournament } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, titleCase } from "@/lib/format";
import { cn } from "@/lib/utils";

const statusOptions = ["upcoming", "live", "completed", "postponed", "cancelled"] as const;
const formatOptions = ["T20", "T10", "ODI"] as const;
const filterStatuses = ["all", "upcoming", "live", "completed"] as const;
const entryTypes = [
  { value: "match", label: "Match" },
  { value: "practice", label: "Practice" },
  { value: "other", label: "Other" },
] as const;

type MatchForm = {
  title: string;
  entryType: string;
  status: string;
  tournamentId: string;
  homeTeamId: string;
  awayTeamId: string;
  date: string;
  time: string;
  dateTbd: boolean;
  location: string;
  format: string;
  description: string;
  matchNumber: string;
  youtubeLiveUrl: string;
  allowScheduleOverride: boolean;
};

const emptyForm: MatchForm = {
  title: "",
  entryType: "match",
  status: "upcoming",
  tournamentId: "",
  homeTeamId: "",
  awayTeamId: "",
  date: "",
  time: "",
  dateTbd: false,
  location: "",
  format: "T20",
  description: "",
  matchNumber: "",
  youtubeLiveUrl: "",
  allowScheduleOverride: false,
};

function parseSchedule(value: string | null): { date: string; time: string; tbd: boolean } {
  if (!value) return { date: "", time: "", tbd: false };
  const trimmed = value.trim();
  if (/^tbd$/i.test(trimmed)) return { date: "", time: "", tbd: true };
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return { date: trimmed, time: "", tbd: false };
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return { date: "", time: "", tbd: false };
  const pad = (part: number) => String(part).padStart(2, "0");
  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
    tbd: false,
  };
}

function scheduleLabel(value: string | null): string {
  if (!value) return "TBC";
  if (/^tbd$/i.test(value.trim())) return "TBD";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return formatDate(value);
  return formatDateTime(value);
}

function scheduleParts(value: string | null): { date: string; time: string } {
  const label = scheduleLabel(value);
  if (label === "TBC" || label === "TBD") return { date: label, time: "" };
  const [date, time] = label.split(", ");
  return { date: date ?? label, time: time ?? "" };
}

function MatchMeta({
  icon: Icon,
  primary,
  secondary,
  className,
  iconClassName = "h-4 w-4",
}: {
  icon: LucideIcon;
  primary: string;
  secondary?: string;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <div className={className}>
      <div className="flex min-w-0 items-start gap-1.5">
        <Icon className={cn("mt-0.5 shrink-0 text-ink-soft/70", iconClassName)} strokeWidth={1.75} />
        <div className="min-w-0">
          <p className="text-[11px] font-medium leading-snug text-ink">{primary}</p>
          {secondary ? <p className="text-[11px] leading-snug text-ink-soft">{secondary}</p> : null}
        </div>
      </div>
    </div>
  );
}

function matchDateKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function entryLabel(value: string) {
  return entryTypes.find((type) => type.value === value)?.label ?? titleCase(value);
}

function statusTone(status: string) {
  if (status === "live") return "border-red-200 bg-red-50 text-red-700";
  if (status === "completed") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "postponed" || status === "cancelled") return "border-line bg-surface text-ink-soft";
  return "border-ink/15 bg-accent/25 text-ink";
}

function fixtureTitle(match: MatchSummary) {
  if (match.title?.trim()) return match.title;
  if (match.homeTeamName || match.awayTeamName) {
    return `${match.homeTeamName ?? "TBC"} vs ${match.awayTeamName ?? "TBC"}`;
  }
  return entryLabel(match.entryType);
}

export function AdminMatchesPage() {
  const { token, user } = useAuth();
  const canManage = Boolean(user?.roles.some((role) => ["super_admin", "tournament_admin"].includes(role)));
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [blackoutDates, setBlackoutDates] = useState<BlackoutDate[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [tournamentFilter, setTournamentFilter] = useState("all");
  const [teamFilter, setTeamFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [groundFilter, setGroundFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<MatchSummary | null>(null);
  const [form, setForm] = useState<MatchForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [serverConflict, setServerConflict] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.matches().catch(() => []),
      api.tournaments().catch(() => []),
      api.teams().catch(() => []),
      canManage && token ? api.allBlackoutDates(token).catch(() => [] as BlackoutDate[]) : Promise.resolve([] as BlackoutDate[]),
    ])
      .then(([nextMatches, nextTournaments, nextTeams, nextBlackouts]) => {
        if (!active) return;
        setMatches(nextMatches);
        setTournaments(nextTournaments);
        setTeams(nextTeams);
        setBlackoutDates(nextBlackouts);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canManage, reloadKey, token]);

  const tournamentName = (id: string | null) => (id ? tournaments.find((tournament) => tournament.id === id)?.name ?? "—" : "General");

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const groundTerm = groundFilter.trim().toLowerCase();
    return matches.filter((match) => {
      const matchesStatus = statusFilter === "all" || match.status === statusFilter;
      const matchesTournament =
        tournamentFilter === "all" ||
        (tournamentFilter === "general" ? !match.tournamentId : match.tournamentId === tournamentFilter);
      const matchesTeam =
        teamFilter === "all" || match.homeTeamId === teamFilter || match.awayTeamId === teamFilter;
      const matchDate =
        match.scheduledAt && /^\d{4}-\d{2}-\d{2}/.test(match.scheduledAt)
          ? match.scheduledAt.slice(0, 10)
          : null;
      const matchesMonth = !monthFilter || Boolean(matchDate && matchDate.startsWith(monthFilter));
      const matchesRange =
        (!dateFrom || Boolean(matchDate && matchDate >= dateFrom)) &&
        (!dateTo || Boolean(matchDate && matchDate <= dateTo));
      const matchesGround =
        !groundTerm ||
        (match.location ?? "").toLowerCase().includes(groundTerm) ||
        (match.venueName ?? "").toLowerCase().includes(groundTerm);
      const matchesQuery =
        !term ||
        (match.title ?? "").toLowerCase().includes(term) ||
        (match.homeTeamName ?? "").toLowerCase().includes(term) ||
        (match.awayTeamName ?? "").toLowerCase().includes(term) ||
        (match.location ?? "").toLowerCase().includes(term) ||
        (match.venueName ?? "").toLowerCase().includes(term) ||
        (match.matchNumber ?? "").toLowerCase().includes(term);
      return (
        matchesStatus &&
        matchesTournament &&
        matchesTeam &&
        matchesMonth &&
        matchesRange &&
        matchesGround &&
        matchesQuery
      );
    }).sort((a, b) => {
      const time = (value: string | null) => {
        if (!value) return Number.POSITIVE_INFINITY;
        const parsed = new Date(value).getTime();
        return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : parsed;
      };
      return time(a.scheduledAt) - time(b.scheduledAt);
    });
  }, [
    matches,
    query,
    statusFilter,
    tournamentFilter,
    teamFilter,
    monthFilter,
    dateFrom,
    dateTo,
    groundFilter,
  ]);

  const activeFilterCount = [
    teamFilter !== "all",
    Boolean(monthFilter),
    Boolean(dateFrom),
    Boolean(dateTo),
    Boolean(groundFilter),
  ].filter(Boolean).length;

  const clearFilters = () => {
    setQuery("");
    setStatusFilter("all");
    setTournamentFilter("all");
    setTeamFilter("all");
    setMonthFilter("");
    setDateFrom("");
    setDateTo("");
    setGroundFilter("");
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      tournamentId: tournamentFilter !== "all" && tournamentFilter !== "general" ? tournamentFilter : "",
    });
    setFormError(null);
    setServerConflict(null);
    setModalOpen(true);
  };

  const openEdit = (match: MatchSummary) => {
    const schedule = parseSchedule(match.scheduledAt);
    setEditing(match);
    setForm({
      title: match.title ?? "",
      entryType: match.entryType || "match",
      status: match.status,
      tournamentId: match.tournamentId ?? "",
      homeTeamId: match.homeTeamId ?? "",
      awayTeamId: match.awayTeamId ?? "",
      date: schedule.date,
      time: schedule.time,
      dateTbd: schedule.tbd,
      location: match.location ?? match.venueName ?? "",
      format: match.format,
      description: match.description ?? "",
      matchNumber: match.matchNumber ?? "",
      youtubeLiveUrl: match.youtubeLiveUrl ?? "",
      allowScheduleOverride: false,
    });
    setFormError(null);
    setServerConflict(null);
    setModalOpen(true);
  };

  const update = <K extends keyof MatchForm>(key: K, value: MatchForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const selectedTournament = useMemo(
    () => (form.tournamentId ? tournaments.find((tournament) => tournament.id === form.tournamentId) ?? null : null),
    [form.tournamentId, tournaments],
  );

  const scheduleIssues = useMemo(() => {
    const issues: string[] = [];
    const ids = [form.homeTeamId, form.awayTeamId].filter(Boolean);
    if (ids.length === 0) return issues;
    const dateKey = form.dateTbd ? null : form.date;
    const nameOf = (id: string) => teams.find((team) => team.id === id)?.name ?? "Team";

    // Captain-declared blackout dates.
    if (dateKey) {
      for (const row of blackoutDates.filter(
        (item) =>
          item.date === dateKey &&
          ids.includes(item.teamId) &&
          (!item.tournamentId || item.tournamentId === form.tournamentId),
      )) {
        issues.push(
          `${row.teamName ?? nameOf(row.teamId)} has a blackout date on ${formatDate(dateKey)}.`,
        );
      }
    }

    // Tournament limit on matches per team.
    if (form.entryType === "match" && selectedTournament && selectedTournament.maxMatchesPerTeam > 0) {
      for (const id of ids) {
        const count = matches.filter(
          (match) =>
            match.tournamentId === selectedTournament.id &&
            match.entryType === "match" &&
            match.status !== "cancelled" &&
            match.id !== editing?.id &&
            (match.homeTeamId === id || match.awayTeamId === id),
        ).length;
        if (count >= selectedTournament.maxMatchesPerTeam) {
          issues.push(
            `${nameOf(id)} already has ${count} ${count === 1 ? "match" : "matches"} in ${
              selectedTournament.name
            }; the limit is ${selectedTournament.maxMatchesPerTeam} per team.`,
          );
        }
      }
    }

    // Repeated opponents must be allowed by the tournament.
    if (
      form.entryType === "match" &&
      selectedTournament &&
      !selectedTournament.allowRepeatedOpponents &&
      form.homeTeamId &&
      form.awayTeamId
    ) {
      const repeated = matches.some(
        (match) =>
          match.tournamentId === selectedTournament.id &&
          match.entryType === "match" &&
          match.status !== "cancelled" &&
          match.id !== editing?.id &&
          ((match.homeTeamId === form.homeTeamId && match.awayTeamId === form.awayTeamId) ||
            (match.homeTeamId === form.awayTeamId && match.awayTeamId === form.homeTeamId)),
      );
      if (repeated) {
        issues.push(
          `${nameOf(form.homeTeamId)} and ${nameOf(form.awayTeamId)} have already played each other in ${
            selectedTournament.name
          }; repeated opponents are not allowed for this tournament.`,
        );
      }
    }

    // A team can play only one match per calendar day, across all tournaments.
    if (dateKey) {
      const reported = new Set<string>();
      for (const match of matches) {
        if (match.id === editing?.id || match.status === "cancelled") continue;
        if ((match.scheduledAt ?? "").slice(0, 10) !== dateKey) continue;
        const existingGround = (match.location ?? match.venueName ?? "").trim();
        for (const id of ids) {
          if (reported.has(id)) continue;
          if (match.homeTeamId !== id && match.awayTeamId !== id) continue;
          reported.add(id);
          issues.push(
            `${nameOf(id)} already has a match on ${formatDate(dateKey)}${
              existingGround ? ` at ${existingGround}` : ""
            }; a team cannot play more than one match on the same day.`,
          );
        }
      }
    }

    return [...new Set(issues)];
  }, [
    blackoutDates,
    editing?.id,
    form.awayTeamId,
    form.date,
    form.dateTbd,
    form.entryType,
    form.homeTeamId,
    form.location,
    form.tournamentId,
    matches,
    selectedTournament,
    teams,
  ]);

  const handleTournamentChange = (value: string) => {
    const tournament = tournaments.find((item) => item.id === value) ?? null;
    setForm((current) => ({
      ...current,
      tournamentId: value,
      format: tournament?.format ?? current.format,
      location:
        current.location ||
        tournament?.groundName ||
        (tournament?.venueName ? `${tournament.venueName}${tournament.venueCity ? `, ${tournament.venueCity}` : ""}` : ""),
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    if (form.homeTeamId && form.homeTeamId === form.awayTeamId) {
      setFormError("Team A and Team B must be different.");
      return;
    }
    if (!form.date && form.time && !form.dateTbd) {
      setFormError("Choose a date (or set TBD) before adding a time.");
      return;
    }
    if (scheduleIssues.length > 0 && !form.allowScheduleOverride) {
      setFormError(
        `Schedule conflict: ${scheduleIssues.join(" ")} Tick "Schedule anyway" below to override.`,
      );
      return;
    }
    setSaving(true);
    setFormError(null);
    setServerConflict(null);

    const homeName = teams.find((team) => team.id === form.homeTeamId)?.name;
    const awayName = teams.find((team) => team.id === form.awayTeamId)?.name;
    const typeLabel = entryLabel(form.entryType);
    const defaultTitle =
      homeName && awayName
        ? `${homeName} vs ${awayName}`
        : homeName
          ? `${homeName} · ${typeLabel}`
          : typeLabel;
    const scheduledAt = form.dateTbd ? "TBD" : form.date ? (form.time ? `${form.date}T${form.time}` : form.date) : null;

    const payload: MatchInput = {
      title: form.title.trim() || defaultTitle,
      entryType: form.entryType,
      status: form.status,
      tournamentId: form.tournamentId || null,
      homeTeamId: form.homeTeamId || null,
      awayTeamId: form.awayTeamId || null,
      scheduledAt,
      location: form.location.trim() || null,
      format: form.format,
      description: form.description.trim() || null,
      matchNumber: form.matchNumber || null,
      youtubeLiveUrl: form.youtubeLiveUrl.trim() || null,
      allowScheduleOverride: form.allowScheduleOverride,
    };

    try {
      if (editing) await api.updateMatch(token, editing.id, payload);
      else await api.createMatch(token, payload);
      setModalOpen(false);
      setReloadKey((key) => key + 1);
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Unable to save schedule entry.";
      setFormError(message);
      if (/schedule conflict/i.test(message)) setServerConflict(message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (match: MatchSummary) => {
    if (!token) return;
    if (!window.confirm(`Delete "${fixtureTitle(match)}"?`)) return;
    setActionError(null);
    try {
      await api.deleteMatch(token, match.id);
      setReloadKey((key) => key + 1);
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Unable to delete schedule entry.");
    }
  };

  const handleDownloadPdf = async () => {
    if (visible.length === 0) return;

    setActionError(null);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);

      const logoData = await new Promise<string | null>((resolve) => {
        const image = new Image();
        image.onload = () => {
          const targetWidth = 488;
          const canvas = document.createElement("canvas");
          canvas.width = targetWidth;
          canvas.height = Math.round((image.height / image.width) * targetWidth);
          const context = canvas.getContext("2d");
          if (!context) {
            resolve(null);
            return;
          }
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/png"));
        };
        image.onerror = () => resolve(null);
        image.src = cloudinaryAssetUrl("/brand/acticos-sports-events-light.png");
      });

      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const generatedAt = new Date();
      const generatedLabel = formatDateTime(generatedAt.toISOString());
      const ink: [number, number, number] = [10, 10, 10];
      const lime: [number, number, number] = [183, 242, 77];
      const muted: [number, number, number] = [91, 91, 87];

      // Branded header band
      doc.setFillColor(...ink);
      doc.rect(0, 0, pageWidth, 96, "F");
      doc.setFillColor(...lime);
      doc.rect(0, 96, pageWidth, 4, "F");

      if (logoData) {
        doc.addImage(logoData, "PNG", 40, 28, 122, 35);
      } else {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(20);
        doc.setTextColor(255, 255, 255);
        doc.text("ACTICOS", 40, 48);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(...lime);
        doc.text("S P O R T S   A N D   E V E N T S", 40, 60);
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(255, 255, 255);
      doc.text("Matches & Schedule", pageWidth - 40, 44, { align: "right" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(200, 200, 200);
      doc.text(`Generated ${generatedLabel}`, pageWidth - 40, 60, { align: "right" });
      doc.setTextColor(...lime);
      doc.text(`${visible.length} fixtures`, pageWidth - 40, 74, { align: "right" });

      const upcomingCount = visible.filter(
        (match) => match.status === "upcoming" || match.status === "scheduled",
      ).length;
      const liveCount = visible.filter((match) => match.status === "live").length;
      const completedCount = visible.filter((match) => match.status === "completed").length;

      // Summary strip
      let cursor = 118;
      doc.setFillColor(246, 246, 244);
      doc.roundedRect(40, cursor, pageWidth - 80, 48, 6, 6, "F");
      const statWidth = (pageWidth - 80) / 4;
      [
        { label: "Total fixtures", value: visible.length },
        { label: "Upcoming", value: upcomingCount },
        { label: "Live", value: liveCount },
        { label: "Completed", value: completedCount },
      ].forEach((stat, index) => {
        const x = 56 + index * statWidth;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(16);
        doc.setTextColor(...ink);
        doc.text(String(stat.value), x, cursor + 22);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(...muted);
        doc.text(stat.label, x, cursor + 37);
      });
      cursor += 48 + 18;

      const tournamentLabel =
        tournamentFilter === "all"
          ? "All tournaments"
          : tournamentFilter === "general"
            ? "General / no tournament"
            : tournaments.find((tournament) => tournament.id === tournamentFilter)?.name ?? "Tournament";
      const teamLabel =
        teamFilter === "all" ? "All teams" : teams.find((team) => team.id === teamFilter)?.name ?? "Team";
      const filterBits = [
        statusFilter !== "all" ? `Status: ${titleCase(statusFilter)}` : null,
        `Tournament: ${tournamentLabel}`,
        `Team: ${teamLabel}`,
        monthFilter ? `Month: ${monthFilter}` : null,
        dateFrom || dateTo ? `Range: ${dateFrom || "start"} to ${dateTo || "end"}` : null,
        groundFilter ? `Ground: ${groundFilter}` : null,
        query ? `Search: ${query}` : null,
      ].filter(Boolean) as string[];
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...muted);
      const filterText = doc.splitTextToSize(`Filters · ${filterBits.join(" · ")}`, pageWidth - 80);
      doc.text(filterText, 40, cursor);
      cursor += filterText.length * 10 + 10;

      autoTable(doc, {
        startY: cursor,
        head: [["Date & time", "Fixture", "Type", "Tournament", "Venue", "Status"]],
        body: visible.map((match) => [
          scheduleLabel(match.scheduledAt),
          match.homeTeamName || match.awayTeamName
            ? `${match.homeTeamName ?? "TBC"} vs ${match.awayTeamName ?? "TBC"}`
            : fixtureTitle(match),
          entryLabel(match.entryType),
          tournamentName(match.tournamentId),
          match.location ?? match.venueName ?? "TBA",
          titleCase(match.status),
        ]),
        theme: "plain",
        styles: {
          font: "helvetica",
          fontSize: 8,
          cellPadding: { top: 7, right: 6, bottom: 7, left: 6 },
          textColor: [40, 40, 40],
          overflow: "linebreak",
          valign: "middle",
        },
        headStyles: {
          fillColor: ink,
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 7.5,
          cellPadding: { top: 7, right: 6, bottom: 7, left: 6 },
        },
        alternateRowStyles: { fillColor: [250, 250, 248] },
        columnStyles: {
          0: { cellWidth: 115 },
          1: { cellWidth: 225 },
          2: { cellWidth: 50 },
          3: { cellWidth: 135 },
          4: { cellWidth: 165 },
          5: { cellWidth: 72 },
        },
        margin: { top: 52, left: 40, right: 40, bottom: 46 },
        didParseCell: (data) => {
          if (data.section === "body" && data.column.index === 5) {
            const status = String(data.cell.raw).toLowerCase();
            if (status === "live") data.cell.styles.textColor = [200, 30, 30];
            else if (status === "completed") data.cell.styles.textColor = [22, 128, 61];
            else if (status === "cancelled" || status === "postponed" || status === "archived") {
              data.cell.styles.textColor = [120, 120, 115];
            }
          }
        },
        didDrawCell: (data) => {
          if (data.section === "body") {
            doc.setDrawColor(231, 231, 227);
            doc.setLineWidth(0.4);
            doc.line(
              data.cell.x,
              data.cell.y + data.cell.height,
              data.cell.x + data.cell.width,
              data.cell.y + data.cell.height,
            );
          }
        },
        didDrawPage: (data) => {
          if (data.pageNumber > 1) {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(9);
            doc.setTextColor(...ink);
            doc.text("ACTICOS · Matches & Schedule", 40, 30);
            doc.setFont("helvetica", "normal");
            doc.setFontSize(7.5);
            doc.setTextColor(120, 120, 115);
            doc.text(generatedLabel, pageWidth - 40, 30, { align: "right" });
            doc.setDrawColor(231, 231, 227);
            doc.setLineWidth(0.5);
            doc.line(40, 38, pageWidth - 40, 38);
          }
        },
      });

      const pageCount = doc.getNumberOfPages();
      for (let page = 1; page <= pageCount; page += 1) {
        doc.setPage(page);
        doc.setDrawColor(231, 231, 227);
        doc.setLineWidth(0.5);
        doc.line(40, pageHeight - 32, pageWidth - 40, pageHeight - 32);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(120, 120, 115);
        doc.text("ACTICOS Sports and Events", 40, pageHeight - 18);
        doc.text(`Generated ${generatedLabel}`, pageWidth / 2, pageHeight - 18, { align: "center" });
        doc.text(`Page ${page} of ${pageCount}`, pageWidth - 40, pageHeight - 18, { align: "right" });
      }

      const stamp = generatedAt.toISOString().slice(0, 16).replace(/[:T]/g, "-");
      doc.save(`acticos-matches-schedule-${stamp}.pdf`);
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Unable to generate the PDF.");
    }
  };

  return (
    <div className={cn("mx-auto w-full max-w-[1480px]", canManage && "pb-24 xl:pb-0")}>
      <AdminPageHeader
        title="Matches & Schedule"
        description="Schedule matches, practices and custom entries with teams, venues and timing."
        actions={
          <>
            {canManage ? (
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                disabled={loading}
                className={buttonStyles({ variant: "outline", size: "md" })}
              >
                <Upload className="h-4 w-4" />
                Import Excel
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={visible.length === 0}
              className={buttonStyles({ variant: "outline", size: "md" })}
            >
              <Download className="h-4 w-4" />
              Download PDF
            </button>
          </>
        }
      />

      {actionError ? (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {actionError}
        </div>
      ) : null}

      {/* Status tabs + primary controls */}
      <div className="mt-6 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {filterStatuses.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={cn(adminFilterTabClass(statusFilter === status), "shrink-0")}
            >
              {status === "all" ? "All" : titleCase(status)}
              <span className={cn("ml-1.5 tabular-nums text-[11px]", statusFilter === status ? "text-white/65" : "text-ink-soft")}>
                {status === "all" ? matches.length : matches.filter((match) => match.status === status).length}
              </span>
            </button>
          ))}
        </div>

        <div className="hidden items-center gap-2 xl:flex">
          <select
            value={tournamentFilter}
            onChange={(event) => setTournamentFilter(event.target.value)}
            className={cn(adminSelectPillClass, "w-56")}
            aria-label="Filter by tournament"
          >
            <option value="all">All tournaments</option>
            <option value="general">General / No tournament</option>
            {tournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>{tournament.name}</option>
            ))}
          </select>
          <div className="relative w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search fixtures or teams"
              className={adminSearchClass}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 xl:hidden">
          <select
            value={tournamentFilter}
            onChange={(event) => setTournamentFilter(event.target.value)}
            className={cn(adminSelectPillClass, "min-w-0 flex-1")}
            aria-label="Filter by tournament"
          >
            <option value="all">All tournaments</option>
            <option value="general">General / No tournament</option>
            {tournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>{tournament.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowSearch((open) => !open)}
            aria-label="Search fixtures"
            aria-expanded={showSearch || Boolean(query)}
            className="relative grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink-soft transition-colors hover:border-ink hover:text-ink"
          >
            <Search className="h-4 w-4" />
            {query ? <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-ink" /> : null}
          </button>
          <button
            type="button"
            onClick={() => setShowFilters((open) => !open)}
            aria-expanded={showFilters}
            aria-controls="matches-filters"
            aria-label="Filters"
            className="relative grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink-soft transition-colors hover:border-ink hover:text-ink"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {activeFilterCount > 0 ? (
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[9px] font-medium text-white">
                {activeFilterCount}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {(showSearch || query) ? (
        <div className="relative mt-2 xl:hidden">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search fixtures or teams"
            className={adminSearchClass}
            autoFocus
          />
        </div>
      ) : null}

      <div
        id="matches-filters"
        className={cn(
          "mt-3 rounded-xl bg-white p-4",
          showFilters ? "block" : "hidden xl:block",
        )}
      >
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,0.8fr)_minmax(0,2.2fr)_minmax(0,0.85fr)_auto] xl:items-end">
          <label className="block min-w-0">
            <span className="mb-1 block text-xs text-ink-soft">Team</span>
            <select
              value={teamFilter}
              onChange={(event) => setTeamFilter(event.target.value)}
              className={adminFieldClass}
            >
              <option value="all">All teams</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className="mb-1 block text-xs text-ink-soft">Month</span>
            <AdminMonthInput
              value={monthFilter}
              onChange={setMonthFilter}
              ariaLabel="Filter by month"
              placeholder="Any month"
            />
          </label>

          <div className="col-span-2 min-w-0 xl:col-span-1">
            <span className="mb-1 block text-xs text-ink-soft">Date range</span>
            <div className="flex items-center gap-2">
              <AdminDateInput
                value={dateFrom}
                onChange={setDateFrom}
                ariaLabel="From date"
                placeholder="From"
                className="min-w-0 flex-1"
              />
              <span className="text-xs text-ink-soft">to</span>
              <AdminDateInput
                value={dateTo}
                onChange={setDateTo}
                ariaLabel="To date"
                placeholder="To"
                className="min-w-0 flex-1"
              />
            </div>
          </div>

          <label className="col-span-2 block min-w-0 xl:col-span-1">
            <span className="mb-1 block text-xs text-ink-soft">Ground</span>
            <input
              type="search"
              value={groundFilter}
              onChange={(event) => setGroundFilter(event.target.value)}
              placeholder="Ground"
              className={adminFieldClass}
            />
          </label>

          <div className="col-span-2 flex items-center gap-2 xl:col-span-1 xl:justify-end">
            <button
              type="button"
              onClick={clearFilters}
              className={buttonStyles({
                variant: "outline",
                size: "sm",
                className: "h-10 flex-1 justify-center whitespace-nowrap xl:flex-none",
              })}
            >
              <FilterX className="h-3.5 w-3.5" />
              Clear
            </button>
            {canManage ? (
              <button
                type="button"
                onClick={openCreate}
                className={buttonStyles({
                  size: "sm",
                  className: "hidden h-10 whitespace-nowrap px-4 xl:inline-flex",
                })}
              >
                <Plus className="h-3.5 w-3.5" />
                New match / schedule
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {loading ? (
        <div className={cn("mt-6 flex items-center justify-center p-14 text-sm text-ink-soft", adminCardClass)}>
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-ink" />
          Loading schedule…
        </div>
      ) : visible.length === 0 ? (
        <div className={cn("mt-6 p-12 text-center", adminCardClass)}>
          <p className="font-display text-xl font-bold text-ink">No fixtures found</p>
          <p className="mt-1.5 text-sm text-ink-soft">Try a different filter or add a new schedule entry.</p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {visible.map((match) => {
            const teamsLine =
              match.homeTeamName || match.awayTeamName
                ? `${match.homeTeamName ?? "TBC"} vs ${match.awayTeamName ?? "TBC"}`
                : null;
            const rawTitle = match.title?.trim();
            const displayTitle = teamsLine ?? rawTitle ?? entryLabel(match.entryType);
            const eyebrow = teamsLine && rawTitle ? rawTitle : entryLabel(match.entryType);
            const subtitle = match.matchNumber?.trim() ? `Match ${match.matchNumber.trim()}` : "";
            const schedule = scheduleParts(match.scheduledAt);
            const venue = match.location ?? match.venueName ?? "TBA";
            const rowDate = matchDateKey(match.scheduledAt);
            const rowBlackouts = rowDate
              ? blackoutDates.filter(
                  (row) =>
                    row.date === rowDate &&
                    (row.teamId === match.homeTeamId || row.teamId === match.awayTeamId) &&
                    (!row.tournamentId || row.tournamentId === match.tournamentId),
                )
              : [];

            return (
              <article
                key={match.id}
                className={cn(adminCardClass, "p-4 transition-colors hover:bg-surface/40 sm:p-5")}
              >
                <div className="flex items-start gap-3 xl:items-center xl:gap-5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent/25 text-ink">
                    <Trophy className="h-5 w-5" strokeWidth={1.75} />
                  </span>

                  <div className="min-w-0 flex-1 xl:w-[30%] xl:flex-none">
                    <div className="flex items-start justify-between gap-2 xl:block">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-ink-soft">{eyebrow}</p>
                        <p className="mt-0.5 text-sm font-semibold leading-snug text-ink">{displayTitle}</p>
                        {subtitle ? (
                          <p className="mt-0.5 truncate text-[11px] text-ink-soft">{subtitle}</p>
                        ) : null}
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium xl:hidden",
                          statusTone(match.status),
                        )}
                      >
                        {titleCase(match.status)}
                      </span>
                    </div>

                    {rowBlackouts.length > 0 || match.youtubeLiveUrl ? (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {rowBlackouts.length > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                            <CalendarOff className="h-3 w-3" />
                            Blackout:{" "}
                            {rowBlackouts
                              .map((row) => row.teamName ?? teams.find((team) => team.id === row.teamId)?.name ?? "Team")
                              .join(", ")}
                          </span>
                        ) : null}
                        {match.youtubeLiveUrl ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-700">
                            <Youtube className="h-3 w-3" />
                            YouTube
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  <span className="hidden h-10 w-px shrink-0 bg-accent/70 xl:block" />

                  <div className="hidden min-w-0 flex-1 xl:grid xl:grid-cols-3">
                    <MatchMeta className="pr-3" icon={Trophy} primary={tournamentName(match.tournamentId)} />
                    <MatchMeta
                      className="border-l border-line px-3"
                      icon={CalendarDays}
                      primary={schedule.date}
                      secondary={schedule.time}
                    />
                    <MatchMeta className="border-l border-line pl-3" icon={MapPin} primary={venue} />
                  </div>

                  <div className="hidden shrink-0 items-center gap-2 xl:flex">
                    <span
                      className={cn(
                        "rounded-md border px-2.5 py-1 text-[11px] font-medium",
                        statusTone(match.status),
                      )}
                    >
                      {titleCase(match.status)}
                    </span>
                    {canManage ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openEdit(match)}
                          aria-label={`Edit ${fixtureTitle(match)}`}
                          className="grid h-9 w-9 place-items-center rounded-full bg-surface text-ink-soft transition-colors hover:bg-surface-strong hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(match)}
                          aria-label={`Delete ${fixtureTitle(match)}`}
                          className="grid h-9 w-9 place-items-center rounded-full bg-red-50 text-red-500 transition-colors hover:bg-red-100 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-[1.3fr_1.25fr_1fr] xl:hidden">
                  <MatchMeta
                    className="pr-2"
                    icon={Trophy}
                    primary={tournamentName(match.tournamentId)}
                    iconClassName="h-3.5 w-3.5"
                  />
                  <MatchMeta
                    className="border-l border-line px-2"
                    icon={CalendarDays}
                    primary={schedule.date}
                    secondary={schedule.time}
                    iconClassName="h-3.5 w-3.5"
                  />
                  <MatchMeta
                    className="border-l border-line pl-2"
                    icon={MapPin}
                    primary={venue}
                    iconClassName="h-3.5 w-3.5"
                  />
                </div>

                {canManage ? (
                  <div className="mt-3 flex items-center justify-end gap-1.5 xl:hidden">
                    <button
                      type="button"
                      onClick={() => openEdit(match)}
                      aria-label={`Edit ${fixtureTitle(match)}`}
                      className="grid h-10 w-10 place-items-center rounded-full bg-surface text-ink-soft transition-colors hover:bg-surface-strong hover:text-ink"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(match)}
                      aria-label={`Delete ${fixtureTitle(match)}`}
                      className="grid h-10 w-10 place-items-center rounded-full bg-red-50 text-red-500 transition-colors hover:bg-red-100 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      {canManage ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur xl:hidden">
          <button
            type="button"
            onClick={openCreate}
            className={buttonStyles({ size: "md", className: "w-full justify-center" })}
          >
            <Plus className="h-4 w-4" />
            New match / schedule
          </button>
        </div>
      ) : null}

      <MatchImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        token={token}
        teams={teams}
        tournaments={tournaments}
        existingMatches={matches}
        initialTournamentId={
          tournamentFilter !== "all" && tournamentFilter !== "general" ? tournamentFilter : ""
        }
        onImported={() => {
          setReloadKey((key) => key + 1);
          window.dispatchEvent(new Event("acticos:data-updated"));
        }}
      />

      <AdminModal
        open={modalOpen}
        title={editing ? "Edit Match / Schedule Entry" : "New Match / Schedule Entry"}
        description={editing ? "Update the fixture, timing and notes." : "Add a match, practice or custom schedule entry."}
        onClose={() => setModalOpen(false)}
        size="lg"
      >
        {formError ? (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {formError}
          </div>
        ) : null}

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="mt-title" className={adminLabelClass}>Title / fixture name</label>
            <input
              id="mt-title"
              value={form.title}
              onChange={(event) => update("title", event.target.value)}
              placeholder="e.g. League Match / Morning Practice Session…"
              className={adminFieldClass}
            />
            <p className="mt-1.5 text-xs text-ink-soft">If left blank, defaults to “Team A vs Team B” or the entry type.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="mt-type" className={adminLabelClass}>Type *</label>
              <select id="mt-type" required value={form.entryType} onChange={(event) => update("entryType", event.target.value)} className={adminFieldClass}>
                {entryTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="mt-status" className={adminLabelClass}>Status *</label>
              <select id="mt-status" required value={form.status} onChange={(event) => update("status", event.target.value)} className={adminFieldClass}>
                {statusOptions.map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="mt-tournament" className={adminLabelClass}>Tournament</label>
            <select id="mt-tournament" value={form.tournamentId} onChange={(event) => handleTournamentChange(event.target.value)} className={adminFieldClass}>
              <option value="">-- General / All Tournaments --</option>
              {tournaments.map((tournament) => <option key={tournament.id} value={tournament.id}>{tournament.name}</option>)}
            </select>
            {selectedTournament ? (
              <p className="mt-1.5 text-xs text-ink-soft">
                {selectedTournament.format} · {selectedTournament.oversPerMatch} overs · {selectedTournament.ballType} ·{" "}
                {selectedTournament.maxMatchesPerTeam > 0
                  ? `${selectedTournament.maxMatchesPerTeam} match${selectedTournament.maxMatchesPerTeam === 1 ? "" : "es"} per team`
                  : "Unlimited matches per team"}
                {selectedTournament.allowRepeatedOpponents ? " · repeats allowed" : " · no repeated opponents"}
                {selectedTournament.groundName ? ` · ${selectedTournament.groundName}` : ""}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="mt-home" className={adminLabelClass}>Team A (optional)</label>
              <select id="mt-home" value={form.homeTeamId} onChange={(event) => update("homeTeamId", event.target.value)} className={adminFieldClass}>
                <option value="">-- Select Team A --</option>
                {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="mt-away" className={adminLabelClass}>Team B (optional)</label>
              <select id="mt-away" value={form.awayTeamId} onChange={(event) => update("awayTeamId", event.target.value)} className={adminFieldClass}>
                <option value="">-- Select Team B --</option>
                {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="mt-date" className={adminLabelClass}>Date (optional / TBD)</label>
                <button
                  type="button"
                  onClick={() => setForm((current) => ({ ...current, dateTbd: !current.dateTbd, time: current.dateTbd ? current.time : "" }))}
                  className={cn(
                    "rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors",
                    form.dateTbd
                      ? "border-ink bg-accent text-ink"
                      : "border-line bg-white text-ink-soft hover:border-ink",
                  )}
                >
                  {form.dateTbd ? "TBD set" : "Set as TBD"}
                </button>
              </div>
              <AdminDateInput
                id="mt-date"
                value={form.date}
                onChange={(value) => update("date", value)}
                disabled={form.dateTbd}
                ariaLabel="Match date"
                placeholder="Select date"
              />
              <p className="mt-1.5 text-xs text-ink-soft">Optional. Enter a date, leave blank, or set as TBD to schedule later.</p>
            </div>
            <div>
              <label htmlFor="mt-time" className={adminLabelClass}>Time (optional)</label>
              <input
                id="mt-time"
                type="time"
                disabled={form.dateTbd}
                value={form.time}
                onChange={(event) => update("time", event.target.value)}
                className={cn(adminFieldClass, form.dateTbd && "cursor-not-allowed opacity-50")}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="mt-location" className={adminLabelClass}>Venue / location (optional / TBD)</label>
              <input
                id="mt-location"
                value={form.location}
                onChange={(event) => update("location", event.target.value)}
                placeholder="e.g. Kandivali Ground, Mumbai (or TBD)"
                className={adminFieldClass}
              />
              <p className="mt-1.5 text-xs text-ink-soft">Optional. Leave blank or type TBD to set location later.</p>
            </div>
            <div>
              <label htmlFor="mt-format" className={adminLabelClass}>Format</label>
              <select id="mt-format" value={form.format} onChange={(event) => update("format", event.target.value)} className={adminFieldClass}>
                {formatOptions.map((format) => <option key={format} value={format}>{format}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="mt-youtube" className={adminLabelClass}>YouTube live link (optional)</label>
            <input
              id="mt-youtube"
              type="url"
              value={form.youtubeLiveUrl}
              onChange={(event) => update("youtubeLiveUrl", event.target.value)}
              placeholder="https://www.youtube.com/live/..."
              className={adminFieldClass}
            />
            <p className="mt-1.5 text-xs text-ink-soft">
              Shown as a “Watch on YouTube” link on the match page. Paste a YouTube live or replay URL.
            </p>
          </div>

          <div>
            <label htmlFor="mt-description" className={adminLabelClass}>Description / notes for captains</label>
            <textarea
              id="mt-description"
              rows={3}
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
              placeholder="Any extra details, instructions, or rules for captains…"
              className={adminTextareaClass}
            />
          </div>

          {scheduleIssues.length > 0 || serverConflict ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
              <p className="inline-flex items-center gap-2 text-sm font-bold">
                <CalendarOff className="h-4 w-4" />
                Scheduling conflict
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs font-medium">
                {scheduleIssues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
                {scheduleIssues.length === 0 && serverConflict ? (
                  <li>{serverConflict.replace(/^Schedule conflict:\s*/i, "")}</li>
                ) : null}
              </ul>
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={form.allowScheduleOverride}
                  onChange={(event) => {
                    update("allowScheduleOverride", event.target.checked);
                    setFormError(null);
                  }}
                  className="h-4 w-4 accent-ink"
                />
                Schedule anyway (admin override)
              </label>
            </div>
          ) : null}

          <div className="flex flex-col-reverse items-stretch gap-3 pt-2 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={buttonStyles({ variant: "outline", size: "md" })}
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className={buttonStyles({ size: "md" })}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editing ? "Save Changes" : "Add to Schedule"}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
