import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AlertCircle, CalendarDays, ChevronLeft, ChevronRight, ImagePlus, Loader2, MoreVertical, Pencil, Plus, Search, Trash2, Trophy, Users, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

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
  adminTextareaClass,
} from "@/components/admin/admin-ui";
import { adminButtonStyles as buttonStyles } from "@/components/admin/admin-ui";
import { api, type Tournament, type TournamentInput, type Venue } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateRange, titleCase } from "@/lib/format";
import { resizeImageFile } from "@/lib/image";
import { tournamentImage } from "@/lib/tournament-images";
import { cn } from "@/lib/utils";

const statusOptions = ["upcoming", "scheduled", "live", "completed", "archived"] as const;
const formatOptions = ["T20", "T10", "ODI"] as const;
const categoryOptions = [
  { value: "open", label: "Open" },
  { value: "corporate", label: "Corporate" },
] as const;

type TournamentForm = {
  name: string;
  tournamentType: string;
  category: "open" | "corporate";
  imageUrl: string;
  durationLabel: string;
  startDate: string;
  endDate: string;
  format: string;
  status: string;
  venueId: string;
  prizePool: string;
  maxTeams: string;
  ballType: string;
  oversPerMatch: string;
  maxMatchesPerTeam: string;
  allowRepeatedOpponents: boolean;
  groundName: string;
  description: string;
};

const emptyForm: TournamentForm = {
  name: "",
  tournamentType: "",
  category: "open",
  imageUrl: "",
  durationLabel: "",
  startDate: "",
  endDate: "",
  format: "T20",
  status: "upcoming",
  venueId: "",
  prizePool: "",
  maxTeams: "",
  ballType: "Tennis Ball",
  oversPerMatch: "20",
  maxMatchesPerTeam: "0",
  allowRepeatedOpponents: false,
  groundName: "",
  description: "",
};

function statusTone(status: string) {
  if (status === "live") return "border-red-200 bg-red-50 text-red-700";
  if (status === "scheduled") return "border-sky-200 bg-sky-50 text-sky-700";
  if (status === "completed") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "archived") return "border-line bg-surface text-ink-soft";
  return "border-ink/15 bg-accent/25 text-ink";
}

function categoryTone(category: string | null) {
  if (category === "corporate") return "bg-amber-50 text-amber-800";
  if (category === "open") return "bg-accent/25 text-ink";
  return "bg-surface-strong text-ink-soft";
}

function TournamentMeta({
  icon: Icon,
  primary,
  secondary,
  className,
}: {
  icon: LucideIcon;
  primary: string;
  secondary?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="flex min-w-0 items-start gap-1.5">
        <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-soft/70" strokeWidth={1.75} />
        <div className="min-w-0">
          <p className="text-[11px] font-medium leading-snug text-ink">{primary}</p>
          {secondary ? <p className="text-[11px] leading-snug text-ink-soft">{secondary}</p> : null}
        </div>
      </div>
    </div>
  );
}

export function AdminTournamentsPage() {
  const { token, user } = useAuth();
  const canManage = Boolean(user?.roles.some((role) => ["super_admin", "tournament_admin"].includes(role)));
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Tournament | null>(null);
  const [form, setForm] = useState<TournamentForm>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.tournaments().catch(() => []), api.venues().catch(() => [])])
      .then(([nextTournaments, nextVenues]) => {
        if (!active) return;
        setTournaments(nextTournaments);
        setVenues(nextVenues);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return tournaments.filter((tournament) => {
      const matchesStatus = statusFilter === "all" || tournament.status === statusFilter;
      const matchesCategory =
        categoryFilter === "all" || (tournament.category ?? "open") === categoryFilter;
      const matchesQuery =
        !term ||
        tournament.name.toLowerCase().includes(term) ||
        (tournament.leagueName ?? "").toLowerCase().includes(term) ||
        (tournament.venueCity ?? "").toLowerCase().includes(term);
      return matchesStatus && matchesCategory && matchesQuery;
    });
  }, [categoryFilter, query, statusFilter, tournaments]);

  const categoryFilterOptions = useMemo(
    () =>
      Array.from(new Set(tournaments.map((tournament) => tournament.category ?? "open").filter(Boolean))),
    [tournaments],
  );

  const PER_PAGE = 6;
  const totalPages = Math.max(1, Math.ceil(visible.length / PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = visible.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE);
  const rangeStart = visible.length === 0 ? 0 : (currentPage - 1) * PER_PAGE + 1;
  const rangeEnd = Math.min(currentPage * PER_PAGE, visible.length);

  useEffect(() => {
    setPage(1);
  }, [categoryFilter, query, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (tournament: Tournament) => {
    setEditing(tournament);
    setForm({
      name: tournament.name,
      tournamentType: tournament.tournamentType ?? "",
      category: tournament.category ?? "open",
      imageUrl: tournament.imageUrl ?? "",
      durationLabel: tournament.durationLabel ?? "",
      startDate: tournament.startDate,
      endDate: tournament.endDate,
      format: tournament.format,
      status: tournament.status,
      venueId: tournament.venueId ?? "",
      prizePool: tournament.prizePool ?? "",
      maxTeams: tournament.maxTeams ? String(tournament.maxTeams) : "",
      ballType: tournament.ballType ?? "Tennis Ball",
      oversPerMatch: String(tournament.oversPerMatch ?? 20),
      maxMatchesPerTeam: String(tournament.maxMatchesPerTeam ?? 0),
      allowRepeatedOpponents: tournament.allowRepeatedOpponents ?? false,
      groundName: tournament.groundName ?? "",
      description: tournament.description ?? "",
    });
    setFormError(null);
    setModalOpen(true);
  };

  const update = <K extends keyof TournamentForm>(key: K, value: TournamentForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const selectVenue = (id: string) => {
    const venue = venues.find((item) => item.id === id);
    setForm((current) => ({
      ...current,
      venueId: id,
      groundName: current.groundName || (venue ? `${venue.name}, ${venue.city}` : ""),
    }));
  };

  const fileRef = useRef<HTMLInputElement>(null);

  const handleImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Please choose an image file.");
      return;
    }
    try {
      const dataUrl = await resizeImageFile(file, 1200, 0.82);
      update("imageUrl", dataUrl);
      setFormError(null);
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Could not process the image.");
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    if (!form.name.trim()) {
      setFormError("Enter a tournament name.");
      return;
    }
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      setFormError("The end date cannot be before the start date.");
      return;
    }
    setSaving(true);
    setFormError(null);

    const payload: TournamentInput = {
      name: form.name.trim(),
      startDate: form.startDate.trim(),
      endDate: form.endDate.trim(),
      format: form.format,
      status: form.status,
      venueId: form.venueId || undefined,
      prizePool: form.prizePool.trim() || undefined,
      maxTeams: form.maxTeams ? Number(form.maxTeams) : undefined,
      description: form.description.trim() || undefined,
      tournamentType: form.tournamentType.trim() || undefined,
      category: form.category,
      imageUrl: form.imageUrl || null,
      durationLabel: form.durationLabel.trim() || undefined,
      ballType: form.ballType,
      oversPerMatch: Number(form.oversPerMatch || 20),
      maxMatchesPerTeam: Number(form.maxMatchesPerTeam || 0),
      allowRepeatedOpponents: form.allowRepeatedOpponents,
      groundName: form.groundName.trim() || undefined,
    };

    try {
      if (editing) {
        await api.updateTournament(token, editing.id, payload);
      } else {
        await api.createTournament(token, payload);
      }
      setModalOpen(false);
      setReloadKey((key) => key + 1);
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Unable to save tournament.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tournament: Tournament) => {
    if (!token) return;
    if (!window.confirm(`Delete "${tournament.name}"? This cannot be undone.`)) return;
    setActionError(null);
    try {
      await api.deleteTournament(token, tournament.id);
      setReloadKey((key) => key + 1);
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "Unable to delete tournament.");
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1480px]">
      <AdminPageHeader
        icon={<Trophy className="h-5 w-5" />}
        title="Tournament Management"
        description="Manage and schedule competitions, tournaments and seasons."
        actions={
          canManage ? (
            <button
              type="button"
              onClick={openCreate}
              className={cn(buttonStyles({ size: "md" }), "hidden xl:inline-flex")}
            >
              <Plus className="h-4 w-4" />
              Schedule Tournament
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

      {canManage ? (
        <div className="mt-5 xl:hidden">
          <button
            type="button"
            onClick={openCreate}
            className={buttonStyles({ size: "md", className: "w-full justify-center" })}
          >
            <Plus className="h-4 w-4" />
            Schedule Tournament
          </button>
        </div>
      ) : null}

      <div className="mt-6 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="-mx-1 flex items-center gap-1 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(["all", ...statusOptions] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={cn(adminFilterTabClass(statusFilter === status), "shrink-0")}
            >
              {status === "all" ? "All" : titleCase(status)}
              <span className={cn("ml-1.5 tabular-nums text-[11px]", statusFilter === status ? "text-white/65" : "text-ink-soft")}>
                {status === "all" ? tournaments.length : tournaments.filter((item) => item.status === status).length}
              </span>
            </button>
          ))}
        </div>

        <div className="hidden items-center gap-2 xl:flex">
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className={cn(adminSelectPillClass, "w-48")}
            aria-label="Filter tournaments by category"
          >
            <option value="all">All categories</option>
            {categoryFilterOptions.map((category) => (
              <option key={category} value={category}>
                {titleCase(category)}
              </option>
            ))}
          </select>
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search tournaments"
              className={adminSearchClass}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 xl:hidden">
          <select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className={cn(adminSelectPillClass, "min-w-0 flex-1")}
            aria-label="Filter tournaments by category"
          >
            <option value="all">All categories</option>
            {categoryFilterOptions.map((category) => (
              <option key={category} value={category}>
                {titleCase(category)}
              </option>
            ))}
          </select>
          <div className="relative min-w-0 flex-[1.25]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search tournaments"
              className={adminSearchClass}
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className={cn("mt-6 flex items-center justify-center p-14 text-sm text-ink-soft", adminCardClass)}>
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-ink" />
          Loading tournaments…
        </div>
      ) : visible.length === 0 ? (
        <div className={cn("mt-6 p-12 text-center", adminCardClass)}>
          <p className="font-display text-xl font-semibold text-ink">No tournaments found</p>
          <p className="mt-1.5 text-sm text-ink-soft">Try a different status, category or search.</p>
        </div>
      ) : (
        <div className="mt-5">
          <div className="hidden items-center gap-4 px-5 pb-1 text-xs text-ink-soft xl:grid xl:grid-cols-[minmax(0,1.5fr)_100px_minmax(0,1.25fr)_80px_100px_96px]">
            <span>Tournament</span>
            <span>Category</span>
            <span>Duration</span>
            <span>Teams</span>
            <span>Status</span>
            <span className="text-right">Actions</span>
          </div>

          <div className="space-y-2.5">
            {pageRows.map((tournament) => {
              const typeLabel = tournament.tournamentType?.trim() ?? "";
              const cleanType = typeLabel.toLowerCase().startsWith(tournament.name.toLowerCase())
                ? typeLabel.slice(tournament.name.length).replace(/^[\s–-]+/, "")
                : typeLabel;
              const subtitle =
                [cleanType, tournament.venueCity].filter(Boolean).join(" · ") || tournament.format;
              const duration =
                tournament.durationLabel?.trim() ||
                formatDateRange(tournament.startDate, tournament.endDate);
              return (
                <article key={tournament.id} className={cn(adminCardClass, "p-4 xl:px-5 xl:py-4")}>
                  {/* Mobile / tablet card */}
                  <div className="flex items-start gap-3 xl:hidden">
                    <img
                      src={tournament.imageUrl || tournamentImage(tournament.slug, tournament.name)}
                      alt={tournament.name}
                      loading="lazy"
                      className="h-14 w-14 shrink-0 rounded-lg object-cover"
                    />
                    <span className="h-12 w-px shrink-0 bg-accent/70" />
                    <div className="min-w-0 flex-1">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">{tournament.name}</p>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p className="min-w-0 truncate text-xs text-ink-soft">{subtitle}</p>
                          <div className="flex shrink-0 items-center gap-1">
                            <span
                              className={cn(
                                "rounded-md border px-2 py-0.5 text-[11px] font-medium",
                                statusTone(tournament.status),
                              )}
                            >
                              {titleCase(tournament.status)}
                            </span>
                            {canManage ? (
                            <div className="relative">
                              <button
                                type="button"
                                onClick={() => setMenuId(menuId === tournament.id ? null : tournament.id)}
                                aria-label={`Actions for ${tournament.name}`}
                                aria-haspopup="menu"
                                aria-expanded={menuId === tournament.id}
                                className="grid h-8 w-8 place-items-center rounded-full bg-surface text-ink-soft transition-colors hover:bg-surface-strong hover:text-ink"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </button>
                              {menuId === tournament.id ? (
                                <>
                                  <button
                                    type="button"
                                    aria-label="Close actions menu"
                                    className="fixed inset-0 z-20 cursor-default"
                                    onClick={() => setMenuId(null)}
                                  />
                                  <div
                                    role="menu"
                                    className="absolute right-0 top-9 z-30 w-40 rounded-lg bg-white p-1 shadow-[0_18px_45px_-16px_rgba(10,10,10,0.35)] ring-1 ring-line"
                                  >
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setMenuId(null);
                                        openEdit(tournament);
                                      }}
                                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-ink hover:bg-surface"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                      Edit tournament
                                    </button>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setMenuId(null);
                                        void handleDelete(tournament);
                                      }}
                                      className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      Delete
                                    </button>
                                  </div>
                                </>
                              ) : null}
                            </div>
                          ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 xl:hidden">
                    <TournamentMeta className="pr-2" icon={CalendarDays} primary={duration} />
                    <TournamentMeta
                      className="border-l border-line pl-2"
                      icon={Users}
                      primary={tournament.maxTeams ? `${tournament.maxTeams} Teams` : "—"}
                    />
                  </div>

                  {/* Desktop row */}
                  <div className="hidden xl:grid xl:grid-cols-[minmax(0,1.5fr)_100px_minmax(0,1.25fr)_80px_100px_96px] xl:items-center xl:gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={tournament.imageUrl || tournamentImage(tournament.slug, tournament.name)}
                        alt={tournament.name}
                        loading="lazy"
                        className="h-12 w-12 shrink-0 rounded-lg object-cover"
                      />
                      <span className="h-9 w-px shrink-0 bg-accent/70" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">{tournament.name}</p>
                        <p className="truncate text-xs text-ink-soft">{subtitle}</p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "w-fit rounded-md px-2 py-0.5 text-[11px] font-medium",
                        categoryTone(tournament.category),
                      )}
                    >
                      {titleCase(tournament.category ?? "open")}
                    </span>
                    <div className="flex min-w-0 items-center gap-2 text-sm text-ink-soft">
                      <CalendarDays className="h-4 w-4 shrink-0" />
                      <span className="truncate">{duration}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-ink-soft">
                      <Users className="h-4 w-4 shrink-0" />
                      <span className="tabular-nums">{tournament.maxTeams ?? "—"}</span>
                    </div>
                    <span
                      className={cn(
                        "w-fit rounded-md border px-2 py-0.5 text-[11px] font-medium",
                        statusTone(tournament.status),
                      )}
                    >
                      {titleCase(tournament.status)}
                    </span>
                    <div className="flex justify-end gap-2">
                      {canManage ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(tournament)}
                            aria-label={`Edit ${tournament.name}`}
                            title="Edit tournament"
                            className="grid h-9 w-9 place-items-center rounded-full bg-surface text-ink-soft transition-colors hover:bg-surface-strong hover:text-ink"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(tournament)}
                            aria-label={`Delete ${tournament.name}`}
                            title="Delete tournament"
                            className="grid h-9 w-9 place-items-center rounded-full bg-red-50 text-red-500 transition-colors hover:bg-red-100 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-white px-4 py-3">
            <p className="tabular-nums text-xs text-ink-soft">
              Showing {rangeStart}–{rangeEnd} of {visible.length}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                disabled={currentPage === 1}
                aria-label="Previous page"
                className="grid h-8 w-8 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {Array.from({ length: totalPages }).map((_, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setPage(index + 1)}
                  aria-current={currentPage === index + 1 ? "page" : undefined}
                  className={cn(
                    "grid h-8 min-w-8 place-items-center rounded-lg px-2 text-xs font-medium transition-colors",
                    currentPage === index + 1
                      ? "bg-ink text-white"
                      : "text-ink-soft hover:bg-surface",
                  )}
                >
                  {index + 1}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                disabled={currentPage === totalPages}
                aria-label="Next page"
                className="grid h-8 w-8 place-items-center rounded-lg text-ink-soft transition-colors hover:bg-surface disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <AdminModal
        open={modalOpen}
        title={editing ? "Edit Tournament Settings" : "Schedule Tournament"}
        description={editing ? "Update tournament details, duration and playing configuration." : "Set up a new tournament, duration and playing configuration."}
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
            <label htmlFor="tn-name" className={adminLabelClass}>Tournament name</label>
            <input id="tn-name" required value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="e.g. Summer Cup 2026" className={adminFieldClass} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tn-type" className={adminLabelClass}>Tournament type / edition</label>
              <input id="tn-type" value={form.tournamentType} onChange={(event) => update("tournamentType", event.target.value)} placeholder="e.g. BAPL 3.0 – North Mumbai Edition" className={adminFieldClass} />
            </div>
            <div>
              <label htmlFor="tn-category" className={adminLabelClass}>Category</label>
              <select id="tn-category" value={form.category} onChange={(event) => update("category", event.target.value as "open" | "corporate")} className={adminFieldClass}>
                {categoryOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-ink-soft">Only Open and Corporate categories are shown.</p>
            </div>
          </div>

          <div>
            <label className={adminLabelClass}>Tournament image</label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative h-24 w-full overflow-hidden rounded-lg bg-surface-strong sm:w-40">
                {form.imageUrl ? (
                  <img src={form.imageUrl} alt="Tournament preview" className="h-full w-full object-cover" />
                ) : (
                  <span className="grid h-full w-full place-items-center text-ink-soft/60">
                    <ImagePlus className="h-7 w-7" />
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input ref={fileRef} type="file" accept="image/*" onChange={handleImage} className="hidden" />
                <button type="button" onClick={() => fileRef.current?.click()} className={buttonStyles({ variant: "outline", size: "sm", className: "px-4" })}>
                  <ImagePlus className="h-4 w-4" />
                  {form.imageUrl ? "Change image" : "Upload image"}
                </button>
                {form.imageUrl ? (
                  <button type="button" onClick={() => update("imageUrl", "")} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-red-600 transition-colors hover:bg-red-50">
                    <X className="h-3.5 w-3.5" />
                    Remove
                  </button>
                ) : null}
                <p className="w-full text-[11px] text-ink-soft sm:w-auto">JPG or PNG. Shown on public tournament cards.</p>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tn-duration" className={adminLabelClass}>Duration date range</label>
              <input id="tn-duration" value={form.durationLabel} onChange={(event) => update("durationLabel", event.target.value)} placeholder="e.g. November 2026 – May 2027" className={adminFieldClass} />
              <p className="mt-1 text-[11px] text-ink-soft">Shown on public tournament cards.</p>
            </div>
            <div>
              <label htmlFor="tn-teams" className={adminLabelClass}>Expected team count</label>
              <input id="tn-teams" type="number" min={1} max={256} value={form.maxTeams} onChange={(event) => update("maxTeams", event.target.value)} placeholder="16" className={adminFieldClass} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tn-start" className={adminLabelClass}>Start date</label>
              <AdminDateInput id="tn-start" value={form.startDate} onChange={(value) => update("startDate", value)} ariaLabel="Start date" placeholder="Select start date" />
            </div>
            <div>
              <label htmlFor="tn-end" className={adminLabelClass}>End date</label>
              <AdminDateInput id="tn-end" value={form.endDate} onChange={(value) => update("endDate", value)} ariaLabel="End date" placeholder="Select end date" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tn-status" className={adminLabelClass}>Tournament status</label>
              <select id="tn-status" value={form.status} onChange={(event) => update("status", event.target.value)} className={adminFieldClass}>
                {statusOptions.map((status) => <option key={status} value={status}>{titleCase(status)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="tn-ball" className={adminLabelClass}>Ball type</label>
              <select id="tn-ball" value={form.ballType} onChange={(event) => update("ballType", event.target.value)} className={adminFieldClass}>
                {["Tennis Ball", "Leather Ball", "Soft Ball", "Other"].map((ball) => (
                  <option key={ball} value={ball}>{ball}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tn-format" className={adminLabelClass}>Match format</label>
              <select id="tn-format" value={form.format} onChange={(event) => update("format", event.target.value)} className={adminFieldClass}>
                {formatOptions.map((format) => <option key={format} value={format}>{format}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="tn-overs" className={adminLabelClass}>Overs per match</label>
              <input id="tn-overs" type="number" min={1} max={200} value={form.oversPerMatch} onChange={(event) => update("oversPerMatch", event.target.value)} placeholder="20" className={adminFieldClass} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tn-max-matches" className={adminLabelClass}>Max matches per team</label>
              <input id="tn-max-matches" type="number" min={0} max={100} value={form.maxMatchesPerTeam} onChange={(event) => update("maxMatchesPerTeam", event.target.value)} placeholder="0" className={adminFieldClass} />
              <p className="mt-1 text-[11px] text-ink-soft">
                0 = unlimited (teams can play multiple matches). Set 1 to allow only one match per team; scheduling a
                second match is blocked.
              </p>
            </div>
            <div>
              <label htmlFor="tn-prize" className={adminLabelClass}>Prize pool</label>
              <input id="tn-prize" value={form.prizePool} onChange={(event) => update("prizePool", event.target.value)} placeholder="₹1,00,000" className={adminFieldClass} />
            </div>
          </div>

          <div>
            <label htmlFor="tn-ground" className={adminLabelClass}>Venue / Ground name</label>
            <input id="tn-ground" value={form.groundName} onChange={(event) => update("groundName", event.target.value)} placeholder="e.g. Wankhede Stadium, Mumbai" className={adminFieldClass} />
          </div>

          <div>
            <label htmlFor="tn-venue" className={adminLabelClass}>Registered venue (optional)</label>
            <select id="tn-venue" value={form.venueId} onChange={(event) => selectVenue(event.target.value)} className={adminFieldClass}>
              <option value="">Venue TBA</option>
              {venues.map((venue) => <option key={venue.id} value={venue.id}>{venue.name} · {venue.city}</option>)}
            </select>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.allowRepeatedOpponents}
              onChange={(event) => update("allowRepeatedOpponents", event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-line accent-ink"
            />
            <span>
              <span className="block font-medium text-ink">Allow repeated opponents</span>
              <span className="mt-0.5 block text-[11px] text-ink-soft">Same two teams can be scheduled to play each other more than once.</span>
            </span>
          </label>

          <div>
            <label htmlFor="tn-description" className={adminLabelClass}>Description</label>
            <textarea id="tn-description" rows={3} value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="Short description for the tournament page…" className={adminTextareaClass} />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={buttonStyles({ variant: "outline", size: "md" })}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={buttonStyles({ size: "md" })}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editing ? "Update Tournament" : "Schedule Tournament"}
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
