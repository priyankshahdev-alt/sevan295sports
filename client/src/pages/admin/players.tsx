import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AlertCircle, Download, Eye, FilterX, Loader2, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";

import {
  AdminDateInput,
  AdminModal,
  AdminPageHeader,
  adminCardClass,
  adminFieldClass,
  adminFilterTabClass,
  adminLabelClass,
  adminSearchClass,
  adminSelectPillClass,
  adminTableHeadClass,
} from "@/components/admin/admin-ui";
import { adminButtonStyles as buttonStyles } from "@/components/admin/admin-ui";
import { api, type Player, type PlayerInput, type Team, type Tournament } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, initials } from "@/lib/format";
import { resizeImageFile } from "@/lib/image";
import { cn } from "@/lib/utils";

const playingStyles = [
  { value: "batter", label: "Batsman" },
  { value: "bowler", label: "Bowler" },
  { value: "all_rounder", label: "All-rounder" },
  { value: "wicketkeeper", label: "Wicketkeeper" },
];

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const sleeveTypes = ["Full Sleeve", "Half Sleeve"];
const tshirtSizes = ["S (36)", "M (40)", "L (44)", "XL (48)", "XXL (52)"];
const trackPantSizes = ["S (30)", "M (32)", "L (34)", "XL (36)", "XXL (38)"];
const OTHER_SIZE = "Other";

const styleLabel = (role: string) => playingStyles.find((style) => style.value === role)?.label ?? role;

type PlayerForm = {
  name: string;
  email: string;
  phone: string;
  alternativeNumber: string;
  dateOfBirth: string;
  bloodGroup: string;
  instagram: string;
  role: string;
  teamId: string;
  jerseyNumber: string;
  jerseyName: string;
  sleeveType: string;
  tshirtSize: string;
  trackPantSize: string;
  emergencyContactName: string;
  emergencyContactNumber: string;
  mcaRegistered: boolean;
  photoUrl: string;
};

const emptyForm: PlayerForm = {
  name: "",
  email: "",
  phone: "",
  alternativeNumber: "",
  dateOfBirth: "",
  bloodGroup: "",
  instagram: "",
  role: "batter",
  teamId: "",
  jerseyNumber: "",
  jerseyName: "",
  sleeveType: "",
  tshirtSize: "",
  trackPantSize: "",
  emergencyContactName: "",
  emergencyContactNumber: "",
  mcaRegistered: false,
  photoUrl: "",
};

function roleTone(role: string) {
  if (role === "bowler") return "border-sky-200 bg-sky-50 text-sky-700";
  if (role === "all_rounder") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (role === "wicketkeeper") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-ink/15 bg-accent/25 text-ink";
}

function csvCell(value: string | number | boolean | null | undefined) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export function AdminPlayersPage() {
  const { token, user } = useAuth();
  const canManage = Boolean(user?.roles.some((role) => ["super_admin", "tournament_admin"].includes(role)));
  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [tournamentFilter, setTournamentFilter] = useState("all");
  const [teamFilter, setTeamFilter] = useState("all");
  const [tab, setTab] = useState<"registered" | "captains">("registered");
  const [modalOpen, setModalOpen] = useState(false);
  const [inspecting, setInspecting] = useState<Player | null>(null);
  const [editing, setEditing] = useState<Player | null>(null);
  const [form, setForm] = useState<PlayerForm>(emptyForm);
  const [tshirtOther, setTshirtOther] = useState(false);
  const [trackOther, setTrackOther] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      api.players().catch(() => []),
      api.teams().catch(() => []),
      api.tournaments().catch(() => []),
    ])
      .then(([nextPlayers, nextTeams, nextTournaments]) => {
        if (!active) return;
        setPlayers(nextPlayers);
        setTeams(nextTeams);
        setTournaments(nextTournaments);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const captainNames = useMemo(
    () => new Set(teams.map((team) => team.captainName?.trim().toLowerCase()).filter(Boolean) as string[]),
    [teams],
  );
  const isCaptain = (player: Player) => captainNames.has(player.name.trim().toLowerCase());

  const tournamentOptions = useMemo(() => {
    const options = tournaments.map((tournament) => ({ id: tournament.id, name: tournament.name }));
    const known = new Set(options.map((option) => option.id));
    for (const player of players) {
      if (player.tournamentId && !known.has(player.tournamentId)) {
        known.add(player.tournamentId);
        options.push({ id: player.tournamentId, name: player.tournamentName ?? "Untitled tournament" });
      }
    }
    return options.sort((a, b) => a.name.localeCompare(b.name));
  }, [players, tournaments]);

  const teamOptions = useMemo(() => {
    if (tournamentFilter === "all") return teams;
    const eligibleTeamIds = new Set(
      players.filter((player) => player.tournamentId === tournamentFilter).map((player) => player.teamId).filter(Boolean),
    );
    return teams.filter((team) => team.tournamentId === tournamentFilter || eligibleTeamIds.has(team.id));
  }, [players, teams, tournamentFilter]);

  const scopedPlayers = useMemo(() => {
    return players.filter((player) => {
      const matchesTournament = tournamentFilter === "all" || player.tournamentId === tournamentFilter;
      const matchesTeam = teamFilter === "all" || player.teamId === teamFilter;
      return matchesTournament && matchesTeam;
    });
  }, [players, teamFilter, tournamentFilter]);

  const scopedCaptains = useMemo(
    () => scopedPlayers.filter((player) => captainNames.has(player.name.trim().toLowerCase())),
    [captainNames, scopedPlayers],
  );

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const base = tab === "captains" ? scopedCaptains : scopedPlayers;
    if (!term) return base;
    return base.filter(
      (player) =>
        player.name.toLowerCase().includes(term) ||
        (player.email ?? "").toLowerCase().includes(term) ||
        (player.phone ?? "").toLowerCase().includes(term) ||
        (player.teamName ?? "").toLowerCase().includes(term) ||
        (player.tournamentName ?? "").toLowerCase().includes(term),
    );
  }, [query, scopedCaptains, scopedPlayers, tab]);

  const activeFilterCount = [tournamentFilter !== "all", teamFilter !== "all"].filter(Boolean).length;

  const handleTournamentFilter = (value: string) => {
    setTournamentFilter(value);
    setTeamFilter((current) => {
      if (current === "all") return current;
      const team = teams.find((item) => item.id === current);
      if (value === "all" || team?.tournamentId === value) return current;
      const stillAvailable = players.some(
        (player) => player.teamId === current && player.tournamentId === value,
      );
      return stillAvailable ? current : "all";
    });
  };

  const clearFilters = () => {
    setTournamentFilter("all");
    setTeamFilter("all");
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setTshirtOther(false);
    setTrackOther(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = async (player: Player) => {
    setActionError(null);
    // The list endpoint returns a lightweight photo URL; fetch the single
    // player so the form edits the stored base64 image instead of that URL.
    let photoUrl = "";
    try {
      const full = await api.player(player.id);
      photoUrl = full.photoUrl || full.avatarUrl || "";
    } catch {
      setActionError("Could not load this player's current photo. Please try again.");
      return;
    }
    setEditing(player);
    setForm({
      name: player.name,
      email: player.email ?? "",
      phone: player.phone ?? "",
      alternativeNumber: player.alternativeNumber ?? "",
      dateOfBirth: player.dateOfBirth ?? "",
      bloodGroup: player.bloodGroup ?? "",
      instagram: player.instagram ?? "",
      role: player.role,
      teamId: player.teamId ?? "",
      jerseyNumber: player.jerseyNumber ?? "",
      jerseyName: player.jerseyName ?? "",
      sleeveType: player.sleeveType ?? "",
      tshirtSize: player.tshirtSize ?? "",
      trackPantSize: player.trackPantSize ?? "",
      emergencyContactName: player.emergencyContactName ?? "",
      emergencyContactNumber: player.emergencyContactNumber ?? "",
      mcaRegistered: player.mcaRegistered ?? false,
      photoUrl,
    });
    setTshirtOther(Boolean(player.tshirtSize && !tshirtSizes.includes(player.tshirtSize)));
    setTrackOther(Boolean(player.trackPantSize && !trackPantSizes.includes(player.trackPantSize)));
    setFormError(null);
    setModalOpen(true);
  };

  const update = <K extends keyof PlayerForm>(key: K, value: PlayerForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const handlePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Please choose an image file.");
      return;
    }
    try {
      const dataUrl = await resizeImageFile(file, 400);
      setForm((current) => ({ ...current, photoUrl: dataUrl }));
      setFormError(null);
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Could not process the image.");
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    setSaving(true);
    setFormError(null);

    const clean = (value: string) => (value.trim() ? value.trim() : undefined);
    const payload: PlayerInput = {
      name: form.name.trim(),
      role: form.role,
      teamId: form.teamId,
      email: clean(form.email),
      phone: clean(form.phone),
      alternativeNumber: clean(form.alternativeNumber),
      dateOfBirth: clean(form.dateOfBirth),
      bloodGroup: clean(form.bloodGroup),
      instagram: clean(form.instagram),
      jerseyNumber: clean(form.jerseyNumber),
      jerseyName: clean(form.jerseyName),
      sleeveType: clean(form.sleeveType),
      tshirtSize: clean(tshirtOther ? form.tshirtSize : tshirtSizes.includes(form.tshirtSize) ? form.tshirtSize : ""),
      trackPantSize: clean(trackOther ? form.trackPantSize : trackPantSizes.includes(form.trackPantSize) ? form.trackPantSize : ""),
      emergencyContactName: clean(form.emergencyContactName),
      emergencyContactNumber: clean(form.emergencyContactNumber),
      mcaRegistered: form.mcaRegistered,
      photoUrl: form.photoUrl,
    };

    try {
      if (editing) await api.updatePlayer(token, editing.id, payload);
      else await api.createPlayer(token, payload);
      setModalOpen(false);
      setReloadKey((key) => key + 1);
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Unable to save player.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (player: Player) => {
    if (!token) return;
    if (!window.confirm(`Delete player "${player.name}"?`)) return;
    setActionError(null);
    try {
      await api.deletePlayer(token, player.id);
      setReloadKey((key) => key + 1);
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Unable to delete player.");
    }
  };

  const exportExcel = () => {
    const rows = [
      [
        "Full Name",
        "Email",
        "Mobile",
        "Alternative Number",
        "Date of Birth",
        "Blood Group",
        "Instagram",
        "Team",
        "Playing Style",
        "Jersey Number",
        "Name on Jersey",
        "Sleeve Type",
        "T-Shirt Size",
        "Track Pant Size",
        "Emergency Contact Name",
        "Emergency Contact Number",
        "MCA Registered Player",
        "Captain",
      ],
      ...visible.map((player) => [
        player.name,
        player.email ?? "",
        player.phone ?? "",
        player.alternativeNumber ?? "",
        player.dateOfBirth ?? "",
        player.bloodGroup ?? "",
        player.instagram ?? "",
        player.teamName ?? "",
        styleLabel(player.role),
        player.jerseyNumber ?? "",
        player.jerseyName ?? "",
        player.sleeveType ?? "",
        player.tshirtSize ?? "",
        player.trackPantSize ?? "",
        player.emergencyContactName ?? "",
        player.emergencyContactNumber ?? "",
        player.mcaRegistered ? "Yes" : "No",
        isCaptain(player) ? "Yes" : "No",
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "acticos-players.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto w-full max-w-[1480px]">
      <AdminPageHeader
        title="Players Management"
        description="Manage registered players, captains, and tournament participation."
        actions={
          <>
            <button type="button" onClick={exportExcel} className={buttonStyles({ variant: "outline", size: "md" })}>
              <Download className="h-4 w-4" />
              Download Excel
            </button>
            {canManage ? (
              <button type="button" onClick={openCreate} className={buttonStyles({ size: "md" })}>
                <Plus className="h-4 w-4" />
                Add Player
              </button>
            ) : null}
          </>
        }
      />

      {actionError ? (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {actionError}
        </div>
      ) : null}

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {([
            ["registered", "Registered Players", scopedPlayers.length],
            ["captains", "Team Captains", scopedCaptains.length],
          ] as const).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={adminFilterTabClass(tab === key)}
            >
              {label}
              <span className={cn("ml-2 tabular-nums text-[11px]", tab === key ? "text-white/65" : "text-ink-soft")}>{count}</span>
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name or email"
            className={adminSearchClass}
          />
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:flex sm:flex-wrap sm:items-center">
        <select
          value={tournamentFilter}
          onChange={(event) => handleTournamentFilter(event.target.value)}
          className={cn(adminSelectPillClass, "w-full sm:w-56")}
          aria-label="Filter players by tournament"
        >
          <option value="all">All tournaments</option>
          {tournamentOptions.map((tournament) => (
            <option key={tournament.id} value={tournament.id}>
              {tournament.name}
            </option>
          ))}
        </select>
        <select
          value={teamFilter}
          onChange={(event) => setTeamFilter(event.target.value)}
          className={cn(adminSelectPillClass, "w-full sm:w-56")}
          aria-label="Filter players by team"
        >
          <option value="all">All teams</option>
          {teamOptions.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>
        {activeFilterCount > 0 ? (
          <button
            type="button"
            onClick={clearFilters}
            className={cn(buttonStyles({ variant: "outline", size: "sm" }), "justify-center")}
          >
            <FilterX className="h-3.5 w-3.5" />
            Clear filters
          </button>
        ) : null}
      </div>

      {loading ? (
        <div className={cn("mt-5 flex items-center justify-center p-14 text-sm text-ink-soft", adminCardClass)}>
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-ink" />
          Loading players…
        </div>
      ) : visible.length === 0 ? (
        <div className={cn("mt-5 p-12 text-center", adminCardClass)}>
          <p className="font-display text-xl font-bold text-ink">No players found</p>
          <p className="mt-1.5 text-sm text-ink-soft">
            {activeFilterCount > 0 ? "Try a different search, tournament or team filter." : "Try a different search or add a new player."}
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 space-y-2 md:hidden">
            {visible.map((player) => {
              const avatar = player.photoUrl || player.avatarUrl;
              return (
                <article key={player.id} className={cn("p-4", adminCardClass)}>
                  <div className="flex items-center gap-3">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt={player.name}
                        loading="lazy"
                        decoding="async"
                        className="h-10 w-10 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-extrabold text-accent">
                        {initials(player.name)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate font-semibold text-ink">
                        {player.name}
                        {isCaptain(player) ? (
                          <span className="shrink-0 rounded-md bg-accent/35 px-1.5 py-0.5 text-[9px] font-medium text-ink">
                            Captain
                          </span>
                        ) : null}
                      </p>
                      <p className="truncate text-xs text-ink-soft">{player.email ?? "No email"}</p>
                      <p className="mt-0.5 truncate text-[11px] text-ink-soft">
                        {styleLabel(player.role)} · {player.teamName ?? "No team"}
                      </p>
                      {player.tournamentName ? (
                        <p className="truncate text-[11px] text-ink-soft">{player.tournamentName}</p>
                      ) : null}
                    </div>
                  </div>
                  {canManage ? (
                    <div className="mt-3 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setInspecting(player)}
                        aria-label={`Inspect ${player.name}`}
                        className="grid h-10 w-10 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface-strong hover:text-ink"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void openEdit(player)}
                        aria-label={`Edit ${player.name}`}
                        className="grid h-10 w-10 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface-strong hover:text-ink"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(player)}
                        aria-label={`Delete ${player.name}`}
                        className="grid h-10 w-10 place-items-center rounded-lg text-red-500 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>

          <div className={cn("mt-5 hidden overflow-hidden md:block", adminCardClass)}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm md:min-w-[600px]">
                <thead className={adminTableHeadClass}>
                  <tr>
                    <th className="px-5 py-3.5">Player</th>
                    <th className="px-3 py-3.5">Role</th>
                    <th className="px-3 py-3.5">Tournament</th>
                    {canManage ? <th className="px-5 py-3.5 text-right">Actions</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((player) => {
                    const avatar = player.photoUrl || player.avatarUrl;
                    return (
                      <tr key={player.id} className="transition-colors hover:bg-surface/65">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {avatar ? (
                              <img
                                src={avatar}
                                alt={player.name}
                                loading="lazy"
                                decoding="async"
                                className="h-9 w-9 shrink-0 rounded-full object-cover"
                              />
                            ) : (
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-extrabold text-accent">
                                {initials(player.name)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="flex items-center gap-1.5 font-semibold text-ink">
                                {player.name}
                                {isCaptain(player) ? (
                                  <span className="rounded-md bg-accent/35 px-1.5 py-0.5 text-[9px] font-medium text-ink">
                                    Captain
                                  </span>
                                ) : null}
                              </p>
                              <p className="truncate text-xs text-ink-soft">{player.email ?? "No email"}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-4 text-ink-soft">{styleLabel(player.role)}</td>
                        <td className="px-3 py-4 text-ink-soft">{player.tournamentName ?? "—"}</td>
                        {canManage ? (
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setInspecting(player)}
                                aria-label={`Inspect ${player.name}`}
                                className="grid h-8 w-8 place-items-center rounded-lg text-ink-soft transition hover:bg-surface-strong hover:text-ink"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button type="button" onClick={() => void openEdit(player)} aria-label={`Edit ${player.name}`} className="grid h-8 w-8 place-items-center rounded-lg text-ink-soft transition hover:bg-surface-strong hover:text-ink">
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button type="button" onClick={() => void handleDelete(player)} aria-label={`Delete ${player.name}`} className="grid h-8 w-8 place-items-center rounded-lg text-red-500 transition hover:bg-red-50 hover:text-red-600">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <AdminModal
        open={Boolean(inspecting)}
        title="Player profile"
        description="Full player details, contact information and kit preferences."
        onClose={() => setInspecting(null)}
        size="lg"
      >
        {inspecting ? (
          <div className="space-y-5">
            <div className="flex overflow-hidden rounded-xl bg-ink text-white">
              {inspecting.photoUrl || inspecting.avatarUrl ? (
                <img
                  src={inspecting.photoUrl || inspecting.avatarUrl || ""}
                  alt={inspecting.name}
                  loading="lazy"
                  className="w-24 shrink-0 self-stretch object-cover sm:w-28"
                />
              ) : (
                <span className="grid w-24 shrink-0 place-items-center self-stretch bg-accent font-display text-2xl font-semibold text-ink sm:w-28">
                  {initials(inspecting.name)}
                </span>
              )}
              <div className="min-w-0 p-4 sm:p-5">
                <p className="truncate font-display text-2xl font-semibold">{inspecting.name}</p>
                <p className="truncate text-sm text-white/65">{inspecting.email ?? "No email"}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className={cn("rounded-md border px-2 py-0.5 text-[10px] font-medium", roleTone(inspecting.role))}>
                    {styleLabel(inspecting.role)}
                  </span>
                  {isCaptain(inspecting) ? (
                    <span className="rounded-md border border-accent/40 bg-accent/20 px-2 py-0.5 text-[10px] font-medium text-accent">
                      Captain
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {[
                ["Mobile", inspecting.phone ?? "—"],
                ["Alternative number", inspecting.alternativeNumber ?? "—"],
                ["Tournament", inspecting.tournamentName ?? "—"],
                ["Team", inspecting.teamName ?? "—"],
                ["Date of birth", inspecting.dateOfBirth ? formatDate(inspecting.dateOfBirth) : "—"],
                ["Blood group", inspecting.bloodGroup ?? "—"],
                ["Jersey number", inspecting.jerseyNumber ?? "—"],
                ["Name on jersey", inspecting.jerseyName ?? "—"],
                ["Sleeve type", inspecting.sleeveType ?? "—"],
                ["T-shirt size", inspecting.tshirtSize ?? "—"],
                ["Track pant size", inspecting.trackPantSize ?? "—"],
                ["Instagram", inspecting.instagram ?? "—"],
                ["Emergency contact", inspecting.emergencyContactName ?? "—"],
                ["Emergency number", inspecting.emergencyContactNumber ?? "—"],
                ["MCA registered", inspecting.mcaRegistered ? "Yes" : "No"],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-soft">{label}</dt>
                  <dd className="mt-0.5 break-words text-sm font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button type="button" onClick={() => setInspecting(null)} className={buttonStyles({ variant: "outline", size: "md" })}>
                Close
              </button>
              {canManage ? (
                <button
                  type="button"
                  onClick={() => {
                    const current = inspecting;
                    setInspecting(null);
                    if (current) openEdit(current);
                  }}
                  className={buttonStyles({ size: "md" })}
                >
                  <Pencil className="h-4 w-4" />
                  Edit profile
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </AdminModal>

      <AdminModal
        open={modalOpen}
        title={editing ? "Edit Player" : "Add Player"}
        description={editing ? "Update player details, kit preferences and tournament participation." : "Register a new player with contact and kit details."}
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
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pl-name" className={adminLabelClass}>Full name</label>
              <input id="pl-name" required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Player name" className={adminFieldClass} />
            </div>
            <div>
              <label htmlFor="pl-email" className={adminLabelClass}>Email</label>
              <input id="pl-email" type="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="player@example.com" className={adminFieldClass} />
            </div>
            <div>
              <label htmlFor="pl-phone" className={adminLabelClass}>Mobile number</label>
              <input id="pl-phone" type="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="+91 98765 43210" className={adminFieldClass} />
            </div>
            <div>
              <label htmlFor="pl-alternative" className={adminLabelClass}>Alternative number</label>
              <input id="pl-alternative" type="tel" maxLength={40} value={form.alternativeNumber} onChange={(event) => update("alternativeNumber", event.target.value)} placeholder="+91 98765 43210" className={adminFieldClass} />
            </div>
            <div>
              <label htmlFor="pl-dob" className={adminLabelClass}>Date of birth</label>
              <AdminDateInput id="pl-dob" value={form.dateOfBirth} onChange={(value) => update("dateOfBirth", value)} ariaLabel="Date of birth" placeholder="Select date of birth" />
            </div>
            <div>
              <label htmlFor="pl-blood" className={adminLabelClass}>Blood group</label>
              <select id="pl-blood" value={form.bloodGroup} onChange={(event) => update("bloodGroup", event.target.value)} className={adminFieldClass}>
                <option value="">Select blood group</option>
                {bloodGroups.map((group) => <option key={group} value={group}>{group}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="pl-instagram" className={adminLabelClass}>Instagram ID</label>
              <input id="pl-instagram" value={form.instagram} onChange={(event) => update("instagram", event.target.value)} placeholder="@username" className={adminFieldClass} />
            </div>
            <div>
              <label htmlFor="pl-team" className={adminLabelClass}>Team</label>
              <select id="pl-team" value={form.teamId} onChange={(event) => update("teamId", event.target.value)} className={adminFieldClass}>
                <option value="">Select Team</option>
                {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="pl-role" className={adminLabelClass}>Playing style</label>
              <select id="pl-role" value={form.role} onChange={(event) => update("role", event.target.value)} className={adminFieldClass}>
                {playingStyles.map((style) => <option key={style.value} value={style.value}>{style.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="pl-jersey" className={adminLabelClass}>Jersey number</label>
              <input id="pl-jersey" value={form.jerseyNumber} onChange={(event) => update("jerseyNumber", event.target.value)} placeholder="45" className={adminFieldClass} />
            </div>
            <div>
              <label htmlFor="pl-jersey-name" className={adminLabelClass}>Name on jersey</label>
              <input id="pl-jersey-name" value={form.jerseyName} onChange={(event) => update("jerseyName", event.target.value)} placeholder="Name on jersey" className={adminFieldClass} />
            </div>
            <div>
              <label htmlFor="pl-sleeve" className={adminLabelClass}>Sleeve type</label>
              <select id="pl-sleeve" value={form.sleeveType} onChange={(event) => update("sleeveType", event.target.value)} className={adminFieldClass}>
                <option value="">Select sleeve type</option>
                {sleeveTypes.map((sleeve) => <option key={sleeve} value={sleeve}>{sleeve}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="pl-tshirt" className={adminLabelClass}>T-shirt size</label>
              <select
                id="pl-tshirt"
                value={tshirtOther ? OTHER_SIZE : tshirtSizes.includes(form.tshirtSize) ? form.tshirtSize : ""}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === OTHER_SIZE) {
                    setTshirtOther(true);
                    update("tshirtSize", "");
                  } else {
                    setTshirtOther(false);
                    update("tshirtSize", value);
                  }
                }}
                className={adminFieldClass}
              >
                <option value="">Select t-shirt size</option>
                {tshirtSizes.map((size) => <option key={size} value={size}>{size}</option>)}
                <option value={OTHER_SIZE}>Other (enter size manually)</option>
              </select>
              {tshirtOther ? (
                <input
                  id="pl-tshirt-other"
                  aria-label="Enter t-shirt size manually"
                  maxLength={20}
                  value={form.tshirtSize}
                  onChange={(event) => update("tshirtSize", event.target.value)}
                  placeholder="Enter t-shirt size"
                  className={`${adminFieldClass} mt-2`}
                />
              ) : null}
            </div>
            <div>
              <label htmlFor="pl-track" className={adminLabelClass}>Track pant size</label>
              <select
                id="pl-track"
                value={trackOther ? OTHER_SIZE : trackPantSizes.includes(form.trackPantSize) ? form.trackPantSize : ""}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === OTHER_SIZE) {
                    setTrackOther(true);
                    update("trackPantSize", "");
                  } else {
                    setTrackOther(false);
                    update("trackPantSize", value);
                  }
                }}
                className={adminFieldClass}
              >
                <option value="">Select track pant size</option>
                {trackPantSizes.map((size) => <option key={size} value={size}>{size}</option>)}
                <option value={OTHER_SIZE}>Other (enter size manually)</option>
              </select>
              {trackOther ? (
                <input
                  id="pl-track-other"
                  aria-label="Enter track pant size manually"
                  maxLength={20}
                  value={form.trackPantSize}
                  onChange={(event) => update("trackPantSize", event.target.value)}
                  placeholder="Enter track pant size"
                  className={`${adminFieldClass} mt-2`}
                />
              ) : null}
            </div>
            <div>
              <label htmlFor="pl-emergency-name" className={adminLabelClass}>Emergency contact name</label>
              <input id="pl-emergency-name" value={form.emergencyContactName} onChange={(event) => update("emergencyContactName", event.target.value)} placeholder="Contact name" className={adminFieldClass} />
            </div>
            <div>
              <label htmlFor="pl-emergency-number" className={adminLabelClass}>Emergency contact number</label>
              <input id="pl-emergency-number" type="tel" value={form.emergencyContactNumber} onChange={(event) => update("emergencyContactNumber", event.target.value)} placeholder="9836856786" className={adminFieldClass} />
            </div>
            <div>
              <label htmlFor="pl-mca" className={adminLabelClass}>MCA registered player?</label>
              <select
                id="pl-mca"
                value={form.mcaRegistered ? "yes" : "no"}
                onChange={(event) => update("mcaRegistered", event.target.value === "yes")}
                className={adminFieldClass}
              >
                <option value="no">No</option>
                <option value="yes">Yes</option>
              </select>
            </div>
          </div>

          <div>
            <p className={adminLabelClass}>Player photo</p>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
              {form.photoUrl ? (
                <img src={form.photoUrl} alt={form.name || "Player"} className="h-16 w-16 rounded-lg object-cover" />
              ) : (
                <span className="grid h-16 w-16 place-items-center rounded-lg bg-ink font-display text-lg font-semibold text-accent">
                  {initials(form.name || "P")}
                </span>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <input ref={fileRef} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
                <button type="button" onClick={() => fileRef.current?.click()} className={buttonStyles({ variant: "outline", size: "sm" })}>
                  <Upload className="h-3.5 w-3.5" />
                  Choose File
                </button>
                {form.photoUrl ? (
                  <button type="button" onClick={() => update("photoUrl", "")} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                ) : (
                  <span className="text-[11px] text-ink-soft">No file chosen</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={buttonStyles({ variant: "outline", size: "md" })}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={buttonStyles({ size: "md" })}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editing ? "Update Player" : "Add Player"}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
