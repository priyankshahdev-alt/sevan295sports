import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AlertCircle, Crown, FileSpreadsheet, Loader2, Pencil, Plus, Search, Trash2, Trophy, Upload, Users } from "lucide-react";

import {
  AdminModal,
  AdminPageHeader,
  adminCardClass,
  adminFieldClass,
  adminFilterTabClass,
  adminLabelClass,
  adminSearchClass,
  adminSelectPillClass,
} from "@/components/admin/admin-ui";
import { TeamCrest } from "@/components/home/team-crest";
import { adminButtonStyles as buttonStyles } from "@/components/admin/admin-ui";
import { api, type Player, type Team, type TeamInput, type TeamJoinRequest, type Tournament } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { resizeSquareImageFile } from "@/lib/image";
import { cn } from "@/lib/utils";

const styleLabels: Record<string, string> = {
  batter: "Batsman",
  bowler: "Bowler",
  all_rounder: "All-Rounder",
  wicketkeeper: "Wicketkeeper",
};

const styleLabel = (role: string) => styleLabels[role] ?? role;

function SquadAvatar({ name, src }: { name: string; src?: string | null }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className="h-9 w-9 shrink-0 rounded-full object-cover"
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-xs font-medium text-accent">
      {initials}
    </span>
  );
}

function autoShortName(name: string) {
  const words = name.replace(/[^a-zA-Z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return words.map((word) => word[0]).join("").toUpperCase().slice(0, 6);
  const single = (words[0] ?? "TM").replace(/[^a-zA-Z0-9]/g, "");
  return single.slice(0, 3).padEnd(2, "X").toUpperCase();
}

function TeamLogo({ team, index, className }: { team: Team; index: number; className?: string }) {
  if (team.logoUrl) {
    return (
      <img
        src={team.logoUrl}
        alt={`${team.name} logo`}
        loading="lazy"
        className={cn("shrink-0 object-contain", className)}
      />
    );
  }
  return (
    <TeamCrest
      name={team.name}
      short={team.shortName}
      tone={index % 2 === 0 ? "gold" : "navy"}
      className={cn("shrink-0", className)}
    />
  );
}

type TeamForm = {
  name: string;
  shortName: string;
  city: string;
  logoUrl: string;
  tournamentId: string;
  captainName: string;
  maxPlayers: string;
  wins: string;
  losses: string;
};

const emptyForm: TeamForm = {
  name: "",
  shortName: "",
  city: "",
  logoUrl: "",
  tournamentId: "",
  captainName: "",
  maxPlayers: "16",
  wins: "0",
  losses: "0",
};

export function AdminTeamsPage() {
  const { token, user } = useAuth();
  const canManage = Boolean(user?.roles.some((role) => ["super_admin", "tournament_admin"].includes(role)));
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [joinRequests, setJoinRequests] = useState<TeamJoinRequest[]>([]);
  const [requestActionId, setRequestActionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [tournamentFilter, setTournamentFilter] = useState("all");
  const [teamTab, setTeamTab] = useState<"all" | "active" | "inactive">("all");
  const [showSearch, setShowSearch] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Team | null>(null);
  const [squadTeam, setSquadTeam] = useState<Team | null>(null);
  const [form, setForm] = useState<TeamForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.teams().catch(() => []), api.players().catch(() => []), api.tournaments().catch(() => [])])
      .then(([nextTeams, nextPlayers, nextTournaments]) => {
        if (!active) return;
        setTeams(nextTeams);
        setPlayers(nextPlayers);
        setTournaments(nextTournaments);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canManage, reloadKey, token]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return teams.filter((team) => {
      const matchesTab =
        teamTab === "all" ||
        (teamTab === "active" ? Boolean(team.tournamentId) : !team.tournamentId);
      if (!matchesTab) return false;
      const matchesTournament =
        tournamentFilter === "all" ||
        (tournamentFilter === "unassigned" ? !team.tournamentId : team.tournamentId === tournamentFilter);
      if (!matchesTournament) return false;
      if (!term) return true;
      return (
        team.name.toLowerCase().includes(term) ||
        team.city.toLowerCase().includes(term) ||
        (team.captainName ?? "").toLowerCase().includes(term) ||
        (team.tournamentName ?? "").toLowerCase().includes(term)
      );
    });
  }, [teams, query, tournamentFilter, teamTab]);

  const tabCounts = useMemo(
    () => ({
      all: teams.length,
      active: teams.filter((team) => Boolean(team.tournamentId)).length,
      inactive: teams.filter((team) => !team.tournamentId).length,
    }),
    [teams],
  );

  const squadCount = (teamId: string) => players.filter((player) => player.teamId === teamId).length;
  const squadPlayers = useMemo(() => {
    if (!squadTeam) return [];
    return players
      .filter((player) => player.teamId === squadTeam.id)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [players, squadTeam]);
  const captainCandidates = useMemo(
    () => (editing ? players.filter((player) => player.teamId === editing.id) : []),
    [editing, players],
  );
  const captainPlayer = useMemo(
    () =>
      captainCandidates.find(
        (player) => form.captainName && player.name.toLowerCase() === form.captainName.toLowerCase(),
      ),
    [captainCandidates, form.captainName],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (team: Team) => {
    setEditing(team);
    setForm({
      name: team.name,
      shortName: team.shortName,
      city: team.city,
      logoUrl: team.logoUrl ?? "",
      tournamentId: team.tournamentId ?? "",
      captainName: team.captainName ?? "",
      maxPlayers: String(team.maxPlayers ?? 16),
      wins: String(team.wins ?? 0),
      losses: String(team.losses ?? 0),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const update = <K extends keyof TeamForm>(key: K, value: TeamForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handleLogo = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Please choose an image file.");
      return;
    }
    try {
      const dataUrl = await resizeSquareImageFile(file, 360);
      update("logoUrl", dataUrl);
      setFormError(null);
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Could not process the logo.");
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    setSaving(true);
    setFormError(null);

    const payload: TeamInput = {
      name: form.name.trim(),
      shortName: form.shortName.trim() || autoShortName(form.name),
      city: form.city.trim(),
      captainName: form.captainName.trim() || null,
      logoUrl: form.logoUrl || null,
      tournamentId: form.tournamentId || null,
      maxPlayers: Number(form.maxPlayers) || 16,
      wins: Number(form.wins) || 0,
      losses: Number(form.losses) || 0,
    };

    try {
      if (editing) await api.updateTeam(token, editing.id, payload);
      else await api.createTeam(token, payload);
      setModalOpen(false);
      setReloadKey((key) => key + 1);
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Unable to save team.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (team: Team) => {
    if (!token) return;
    if (!window.confirm(`Delete team "${team.name}"?`)) return;
    setActionError(null);
    try {
      await api.deleteTeam(token, team.id);
      setReloadKey((key) => key + 1);
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Unable to delete team.");
    }
  };

  const resolveJoinRequest = async (request: TeamJoinRequest, status: "approved" | "rejected") => {
    if (!token) return;
    setActionError(null);
    setRequestActionId(request.id);
    try {
      await api.resolveTeamJoinRequest(token, request.id, status);
      setJoinRequests((rows) => rows.filter((row) => row.id !== request.id));
      setReloadKey((key) => key + 1);
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Unable to update the join request.");
    } finally {
      setRequestActionId(null);
    }
  };

  const handleDownloadSquadExcel = async () => {
    if (!squadTeam || squadPlayers.length === 0) return;
    setActionError(null);
    try {
      const XLSX = await import("xlsx");
      const generatedAt = new Date();
      const captainName = (squadTeam.captainName ?? "").trim().toLowerCase();
      const header: (string | number)[][] = [
        ["ACTICOS Sports and Events"],
        ["Team Squad"],
        ["Team", squadTeam.name],
        ["Tournament", squadTeam.tournamentName ?? "—"],
        ["Captain", squadTeam.captainName ?? "—"],
        ["Players", squadPlayers.length],
        ["Generated", generatedAt.toLocaleString("en-IN")],
        [],
        [
          "Name",
          "Role",
          "Captain",
          "Jersey No",
          "Name on Jersey",
          "T-shirt Size",
          "Track Pant Size",
          "Sleeve",
          "Date of Birth",
          "Blood Group",
          "Mobile",
          "Email",
          "Instagram ID",
          "MCA Registered",
        ],
      ];
      const rows = squadPlayers.map((player) => [
        player.name,
        styleLabel(player.role),
        player.name.trim().toLowerCase() === captainName ? "Yes" : "No",
        player.jerseyNumber ?? "",
        player.jerseyName ?? "",
        player.tshirtSize ?? "",
        player.trackPantSize ?? "",
        player.sleeveType ?? "",
        player.dateOfBirth ?? "",
        player.bloodGroup ?? "",
        player.phone ?? "",
        player.email ?? "",
        player.instagram ?? "",
        player.mcaRegistered ? "Yes" : "No",
      ]);
      const sheet = XLSX.utils.aoa_to_sheet([...header, ...rows]);
      sheet["!cols"] = [28, 14, 10, 10, 15, 14, 16, 12, 14, 12, 15, 32, 22, 15].map((width) => ({ wch: width }));
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, "Squad");
      const fileName = `${squadTeam.name.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "team"}-squad-${generatedAt
        .toISOString()
        .slice(0, 10)}.xlsx`;
      XLSX.writeFile(workbook, fileName);
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Unable to generate the Excel file.");
    }
  };

  const renderTeamActions = (team: Team, className?: string) => {
    if (!canManage) return null;
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <button
          type="button"
          onClick={() => openEdit(team)}
          aria-label={`Edit ${team.name}`}
          title="Edit team"
          className="grid h-9 w-9 place-items-center rounded-full bg-surface text-ink-soft transition-colors hover:bg-surface-strong hover:text-ink"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => void handleDelete(team)}
          aria-label={`Delete ${team.name}`}
          title="Delete team"
          className="grid h-9 w-9 place-items-center rounded-full bg-red-50 text-red-500 transition-colors hover:bg-red-100 hover:text-red-600"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  return (
    <div className={cn("mx-auto w-full max-w-[1480px]", canManage && "pb-24 xl:pb-0")}>
      <AdminPageHeader
        icon={<Users className="h-5 w-5" />}
        title="Teams Management"
        description="Manage team profiles, tournament assignments, captains and squad records."
        actions={
          canManage ? (
            <button
              type="button"
              onClick={openCreate}
              className={cn(buttonStyles({ size: "md" }), "hidden xl:inline-flex")}
            >
              <Plus className="h-4 w-4" />
              New Team
            </button>
          ) : null
        }
      />

      {actionError ? (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {actionError}
        </div>
      ) : null}

      {canManage && joinRequests.length > 0 ? (
        <section className="mt-5 rounded-xl bg-amber-50/70 p-4 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">Team join requests</h2>
              <p className="mt-1 text-xs text-amber-800">Approve a player to add them to the team squad.</p>
            </div>
            <span className="tabular-nums w-fit rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
              {joinRequests.length} pending
            </span>
          </div>
          <div className="mt-4 space-y-4">
            {joinRequests.map((request) => (
              <div key={request.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-ink">{request.playerName ?? "Player"} → {request.teamName ?? "Team"}</p>
                  <p className="text-xs text-ink-soft">{request.playerEmail ?? request.userEmail ?? ""}</p>
                  <p className="mt-1 text-xs text-ink-soft">{request.message || "No message provided."}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" disabled={requestActionId === request.id} onClick={() => void resolveJoinRequest(request, "approved")} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-60">
                    {requestActionId === request.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    Approve
                  </button>
                  <button type="button" disabled={requestActionId === request.id} onClick={() => void resolveJoinRequest(request, "rejected")} className="h-9 rounded-lg border border-red-200 bg-white px-4 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60">
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="mt-6 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {([
            ["all", "All Teams"],
            ["active", "Active"],
            ["inactive", "Inactive"],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTeamTab(key)}
              title={
                key === "active"
                  ? "Teams assigned to a tournament"
                  : key === "inactive"
                    ? "Teams not assigned to a tournament"
                    : undefined
              }
              className={cn(adminFilterTabClass(teamTab === key), "shrink-0")}
            >
              {label}
              <span className={cn("ml-1.5 tabular-nums text-[11px]", teamTab === key ? "text-white/65" : "text-ink-soft")}>
                {tabCounts[key]}
              </span>
            </button>
          ))}
        </div>

        <div className="hidden items-center gap-2 xl:flex">
          <select
            value={tournamentFilter}
            onChange={(event) => setTournamentFilter(event.target.value)}
            className={cn(adminSelectPillClass, "w-56")}
            aria-label="Filter teams by tournament"
          >
            <option value="all">All tournaments</option>
            <option value="unassigned">Unassigned teams</option>
            {tournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>
                {tournament.name}
              </option>
            ))}
          </select>
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search team name"
              className={adminSearchClass}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 xl:hidden">
          <select
            value={tournamentFilter}
            onChange={(event) => setTournamentFilter(event.target.value)}
            className={cn(adminSelectPillClass, "min-w-0 flex-1")}
            aria-label="Filter teams by tournament"
          >
            <option value="all">All tournaments</option>
            <option value="unassigned">Unassigned teams</option>
            {tournaments.map((tournament) => (
              <option key={tournament.id} value={tournament.id}>
                {tournament.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowSearch((open) => !open)}
            aria-label="Search teams"
            aria-expanded={showSearch || Boolean(query)}
            className="relative grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink-soft transition-colors hover:border-ink hover:text-ink"
          >
            <Search className="h-4 w-4" />
            {query ? <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-ink" /> : null}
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
            placeholder="Search team name"
            className={adminSearchClass}
            autoFocus
          />
        </div>
      ) : null}

      {loading ? (
        <div className={cn("mt-5 flex items-center justify-center p-14 text-sm text-ink-soft", adminCardClass)}>
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-ink" />
          Loading teams…
        </div>
      ) : visible.length === 0 ? (
        <div className={cn("mt-5 p-12 text-center", adminCardClass)}>
          <p className="font-display text-xl font-bold text-ink">No teams found</p>
          <p className="mt-1.5 text-sm text-ink-soft">Try a different tournament, search or add a new team.</p>
        </div>
      ) : (
        <div className="mt-5 space-y-2.5">
          <div className="hidden items-center gap-4 px-5 pb-1 text-xs text-ink-soft xl:grid xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_100px_100px]">
            <span>Team</span>
            <span>Assigned tournament</span>
            <span>Captain</span>
            <span>Squad</span>
            <span className="text-right">Actions</span>
          </div>

          {visible.map((team, index) => (
            <article key={team.id} className={cn(adminCardClass, "p-4 xl:px-5 xl:py-4")}>
              {/* Mobile / tablet card */}
              <div className="flex items-center gap-3 xl:hidden">
                <TeamLogo team={team} index={index} className="h-14 w-14" />
                <span className="my-1 w-px shrink-0 self-stretch bg-accent/70" />
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setSquadTeam(team)}
                    title="View squad"
                    className="block max-w-full truncate text-left font-semibold text-ink transition-colors hover:text-accent-dark hover:underline"
                  >
                    {team.name}
                  </button>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-soft">
                    <Trophy className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{team.tournamentName ?? "Not assigned"}</span>
                  </p>
                  {team.captainName ? (
                    <span className="mt-1.5 inline-flex h-7 max-w-full items-center gap-1.5 rounded-md bg-accent/30 px-2 text-xs font-medium text-ink">
                      <Crown className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{team.captainName}</span>
                    </span>
                  ) : null}
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-soft">
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    <span className="tabular-nums">
                      {squadCount(team.id)}/{team.maxPlayers} players
                    </span>
                  </p>
                </div>
                <div className="shrink-0">{renderTeamActions(team, "flex-col")}</div>
              </div>

              {/* Desktop row */}
              <div className="hidden xl:grid xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)_100px_100px] xl:items-center xl:gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <TeamLogo team={team} index={index} className="h-14 w-14" />
                  <span className="h-9 w-px shrink-0 bg-accent/70" />
                  <button
                    type="button"
                    onClick={() => setSquadTeam(team)}
                    title="View squad"
                    className="block max-w-full truncate text-left font-semibold text-ink transition-colors hover:text-accent-dark hover:underline"
                  >
                    {team.name}
                  </button>
                </div>
                <div className="flex min-w-0 items-center gap-2 text-sm text-ink-soft">
                  <Trophy className="h-4 w-4 shrink-0" />
                  <span className="truncate">{team.tournamentName ?? "Not assigned"}</span>
                </div>
                <div className="min-w-0">
                  {team.captainName ? (
                    <span className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-md bg-accent/30 px-2 text-xs font-medium text-ink">
                      <Crown className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{team.captainName}</span>
                    </span>
                  ) : (
                    <span className="text-sm text-ink-soft">—</span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm text-ink-soft">
                  <Users className="h-4 w-4 shrink-0" />
                  <span className="tabular-nums">
                    {squadCount(team.id)}/{team.maxPlayers}
                  </span>
                </div>
                <div className="flex justify-end">{renderTeamActions(team)}</div>
              </div>
            </article>
          ))}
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
            New Team
          </button>
        </div>
      ) : null}

      <AdminModal
        open={modalOpen}
        title={editing ? "Edit Team" : "Create Team"}
        description={editing ? "Manage team identity, tournament assignment and captain." : "Add a new team, assign a tournament and set the captain."}
        onClose={() => setModalOpen(false)}
        size="lg"
      >
        {formError ? (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {formError}
          </div>
        ) : null}

        <form className="space-y-5" onSubmit={handleSubmit}>
          <div>
            <p className={adminLabelClass}>Team logo</p>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">
                {form.logoUrl ? (
                  <img src={form.logoUrl} alt="Team logo" className="h-full w-full object-cover" />
                ) : (
                  <TeamCrest name={form.name || "Team"} short={form.shortName || autoShortName(form.name || "Team")} className="h-14 w-12" />
                )}
              </div>
              <div>
                <input ref={fileRef} type="file" accept="image/*" onChange={handleLogo} className="hidden" />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Choose Logo
                  </button>
                  {form.logoUrl ? (
                    <button
                      type="button"
                      onClick={() => update("logoUrl", "")}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  ) : null}
                </div>
                <p className="mt-2 text-xs text-ink-soft">Upload a square team logo image.</p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tm-name" className={adminLabelClass}>Team name</label>
              <input id="tm-name" required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="e.g. Invictus Cricket Club XI" className={adminFieldClass} />
            </div>
            <div>
              <label htmlFor="tm-city" className={adminLabelClass}>City</label>
              <input id="tm-city" required value={form.city} onChange={(event) => update("city", event.target.value)} placeholder="e.g. Mumbai" className={adminFieldClass} />
            </div>
          </div>

          <div>
            <label htmlFor="tm-tournament" className={adminLabelClass}>Assigned tournament</label>
            <select id="tm-tournament" value={form.tournamentId} onChange={(event) => update("tournamentId", event.target.value)} className={adminFieldClass}>
              <option value="">Select tournament</option>
              {tournaments.map((tournament) => (
                <option key={tournament.id} value={tournament.id}>{tournament.name}</option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={cn(adminLabelClass, "mb-0 inline-flex items-center gap-1.5 text-[11px]")}>
                <Crown className="h-3.5 w-3.5 text-ink" />
                Assign team captain
              </span>
              {editing?.captainName ? (
                <span className="text-xs text-ink-soft">Active: {editing.captainName}</span>
              ) : null}
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <select
                id="tm-captain-player"
                value={captainPlayer?.id ?? ""}
                onChange={(event) => {
                  const player = captainCandidates.find((item) => item.id === event.target.value);
                  update("captainName", player?.name ?? "");
                }}
                className={adminFieldClass}
                disabled={!editing || captainCandidates.length === 0}
              >
                <option value="">
                  {!editing
                    ? "Create the team first"
                    : captainCandidates.length === 0
                      ? "No players in this team"
                      : "Select team player"}
                </option>
                {captainCandidates.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.name} ({styleLabel(player.role)})
                  </option>
                ))}
              </select>
              <input
                id="tm-captain-name"
                value={form.captainName}
                readOnly
                aria-label="Selected captain name"
                placeholder="Captain name"
                className={cn(adminFieldClass, "cursor-default text-ink-soft")}
              />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              {!editing
                ? "Save the team first, add players to the squad from the Players page, then edit the team to assign a captain."
                : captainCandidates.length === 0
                  ? "No players are assigned to this team yet. Add players to the squad from the Players page, then assign a captain."
                  : "Only players in this team are listed. Selecting one sets them as team captain and updates captain access on their dashboard. The previous captain is replaced."}
            </p>
          </div>

          <div>
            <label htmlFor="tm-max" className={adminLabelClass}>Max players</label>
            <input id="tm-max" type="number" min={1} max={100} required value={form.maxPlayers} onChange={(event) => update("maxPlayers", event.target.value)} className={adminFieldClass} />
          </div>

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
              {editing ? "Update Team" : "Create Team"}
            </button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(squadTeam)}
        title={squadTeam ? `${squadTeam.name} — Squad` : "Team squad"}
        description={
          squadTeam
            ? `${squadPlayers.length} ${squadPlayers.length === 1 ? "player" : "players"} · ${
                squadTeam.tournamentName ?? "No tournament"
              }`
            : undefined
        }
        onClose={() => setSquadTeam(null)}
        size="sm"
      >
        {squadTeam ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm">
                <Crown className="h-4 w-4 text-accent-dark" />
                <span className="text-ink-soft">Captain:</span>
                <span className="font-medium text-ink">{squadTeam.captainName ?? "Not assigned"}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleDownloadSquadExcel()}
                disabled={squadPlayers.length === 0}
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Download Excel
              </button>
            </div>

            {squadPlayers.length === 0 ? (
              <div className="rounded-lg bg-surface p-8 text-center text-sm text-ink-soft">
                No players are assigned to this team yet.
              </div>
            ) : (
              <ul className="max-h-[55vh] space-y-0.5 overflow-y-auto">
                {squadPlayers.map((player) => {
                  const avatar = player.photoUrl || player.avatarUrl;
                  const isSkipper =
                    player.name.trim().toLowerCase() ===
                    (squadTeam.captainName ?? "").trim().toLowerCase();
                  return (
                    <li
                      key={player.id}
                      className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface"
                    >
                      <SquadAvatar name={player.name} src={avatar} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                        {player.name}
                      </span>
                      {isSkipper ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-accent/30 px-2 py-0.5 text-[10px] font-medium text-ink">
                          <Crown className="h-2.5 w-2.5" />
                          Captain
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}
      </AdminModal>
    </div>
  );
}
