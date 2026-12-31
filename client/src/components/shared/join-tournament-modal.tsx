import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { CheckCircle2, Loader2, Upload, X } from "lucide-react";

import { buttonStyles } from "@/components/ui/button";
import { api, type Team, type Tournament, type TournamentTeam } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { resizeSquareImageFile } from "@/lib/image";
import { cn } from "@/lib/utils";

interface JoinTournamentModalProps {
  open: boolean;
  onClose: () => void;
  tournament?: {
    id: string;
    slug: string;
    name: string;
    maxTeams?: number | null;
    teams?: TournamentTeam[];
  } | null;
  excludeTournamentIds?: string[];
  onSuccess?: (result: { role: "captain" | "player"; team: Team; tournamentId: string }) => void;
}

export function JoinTournamentModal({
  open,
  onClose,
  tournament: initialTournament,
  excludeTournamentIds = [],
  onSuccess,
}: JoinTournamentModalProps) {
  const { token, user } = useAuth();
  const [role, setRole] = useState<"captain" | "player">("captain");
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedSlug, setSelectedSlug] = useState(initialTournament?.slug ?? "");
  const [availableTeams, setAvailableTeams] = useState<TournamentTeam[]>(initialTournament?.teams ?? []);
  const [selectedMaxTeams, setSelectedMaxTeams] = useState<number | null>(initialTournament?.maxTeams ?? null);
  const [loadingTeams, setLoadingTeams] = useState(false);

  const [teamName, setTeamName] = useState("");
  const [teamCity, setTeamCity] = useState("");
  const [teamPhotoUrl, setTeamPhotoUrl] = useState<string | null>(null);

  const [selectedTeamId, setSelectedTeamId] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSuccessMessage(null);
    if (initialTournament) {
      setSelectedSlug(initialTournament.slug);
      setAvailableTeams(initialTournament.teams ?? []);
      setSelectedMaxTeams(initialTournament.maxTeams ?? null);
    } else {
      api
        .tournaments()
        .then((list) => {
          const excluded = new Set(excludeTournamentIds);
          const openList = list.filter(
            (t) => t.status === "live" && !excluded.has(t.id),
          );
          setTournaments(openList);
          if (openList.length > 0) {
            setSelectedSlug((prev) =>
              prev && openList.some((t) => t.slug === prev) ? prev : openList[0].slug,
            );
          }
        })
        .catch(() => {
          setTournaments([]);
        });
    }
  }, [open, initialTournament, excludeTournamentIds]);

  useEffect(() => {
    if (!open || !selectedSlug) return;
    if (initialTournament && initialTournament.slug === selectedSlug && initialTournament.teams) {
      setAvailableTeams(initialTournament.teams);
      setSelectedMaxTeams(initialTournament.maxTeams ?? null);
      return;
    }
    setLoadingTeams(true);
    api
      .tournament(selectedSlug)
      .then((detail) => {
        setAvailableTeams(detail.teams ?? []);
        setSelectedMaxTeams(detail.maxTeams ?? null);
      })
      .catch(() => {
        setAvailableTeams([]);
        setSelectedMaxTeams(null);
      })
      .finally(() => setLoadingTeams(false));
  }, [open, selectedSlug, initialTournament]);

  const normalizedUserName = user?.name?.trim().toLowerCase() ?? "";
  const myCaptainTeam = normalizedUserName
    ? availableTeams.find((team) => team.captainName?.trim().toLowerCase() === normalizedUserName)
    : undefined;
  const maxTeamsLimit =
    initialTournament?.maxTeams ??
    selectedMaxTeams ??
    tournaments.find((t) => t.slug === selectedSlug)?.maxTeams ??
    null;
  const tournamentFull = Boolean(maxTeamsLimit && availableTeams.length >= maxTeamsLimit);
  const captainDisabled = Boolean(myCaptainTeam) || tournamentFull;

  useEffect(() => {
    if (open && captainDisabled) {
      setRole("player");
    }
  }, [open, captainDisabled]);

  if (!open) return null;

  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("Team photo must be under 8 MB.");
      return;
    }
    try {
      // Store a compact JPEG data URL; the API uploads it to Cloudinary and
      // persists only the resulting HTTPS URL in Firebase (teams.logoUrl).
      const resized = await resizeSquareImageFile(file, 400, 0.85);
      setTeamPhotoUrl(resized);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not process the team photo.");
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!token) {
      setError("Please sign in first.");
      return;
    }
    if (!selectedSlug) {
      setError("Please select a tournament.");
      return;
    }
    if (role === "captain") {
      if (myCaptainTeam) {
        setError(`You are already the captain of ${myCaptainTeam.name} in this tournament.`);
        return;
      }
      if (tournamentFull) {
        setError("This tournament is full. Join an existing team as a Player instead.");
        return;
      }
      if (teamName.trim().length < 2) {
        setError("Please enter a team name (at least 2 characters).");
        return;
      }
      if (availableTeams.some((team) => team.name.trim().toLowerCase() === teamName.trim().toLowerCase())) {
        setError("A team with this name is already registered in this tournament. Join it as a Player instead.");
        return;
      }
    }
    if (role === "player" && !selectedTeamId) {
      setError("Please select a team to join.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const result = await api.joinTournament(
        token,
        selectedSlug,
        role === "captain"
          ? {
              role: "captain",
              teamName: teamName.trim(),
              teamPhotoUrl,
              city: teamCity.trim() || undefined,
            }
          : {
              role: "player",
              teamId: selectedTeamId,
            },
      );
      setSuccessMessage("Registered successfully!");
      onSuccess?.(result);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to join tournament.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg overflow-hidden border border-line bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Join Tournament</h2>
            <p className="text-xs text-ink-soft">
              {initialTournament ? initialTournament.name : "Choose a tournament and your role"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-ink-soft transition hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {!initialTournament ? (
            <div>
              <label htmlFor="join-tournament-select" className="block text-xs font-bold text-ink">
                Select Tournament
              </label>
              <select
                id="join-tournament-select"
                value={selectedSlug}
                onChange={(e) => {
                  setSelectedSlug(e.target.value);
                  setSelectedTeamId("");
                }}
                className="mt-1.5 w-full border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-ink"
              >
                {tournaments.length === 0 ? (
                  <option value="">No open tournaments available</option>
                ) : (
                  tournaments.map((t) => (
                    <option key={t.id} value={t.slug}>
                      {t.name} ({t.format})
                    </option>
                  ))
                )}
              </select>
            </div>
          ) : null}

          <div>
            <span className="block text-xs font-bold text-ink">Join as</span>
            <div className="mt-1.5 grid grid-cols-2 border border-line divide-x divide-line">
              <button
                type="button"
                disabled={captainDisabled}
                onClick={() => {
                  setRole("captain");
                  setError(null);
                }}
                className={cn(
                  "px-4 py-3 text-left text-sm font-semibold transition",
                  captainDisabled
                    ? "cursor-not-allowed bg-surface text-ink-soft/60"
                    : role === "captain"
                      ? "bg-ink text-white"
                      : "bg-white text-ink hover:bg-surface",
                )}
              >
                <p className="leading-tight">Captain</p>
                <p className={cn("mt-0.5 text-[11px] font-normal", role === "captain" && !captainDisabled ? "text-white/70" : "text-ink-soft")}>
                  {myCaptainTeam
                    ? "Already captain of a team"
                    : tournamentFull
                      ? "Tournament is full"
                      : "Create a new team"}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRole("player");
                  setError(null);
                }}
                className={cn(
                  "px-4 py-3 text-left text-sm font-semibold transition",
                  role === "player"
                    ? "bg-ink text-white"
                    : "bg-white text-ink hover:bg-surface",
                )}
              >
                <p className="leading-tight">Player</p>
                <p className={cn("mt-0.5 text-[11px] font-normal", role === "player" ? "text-white/70" : "text-ink-soft")}>
                  Join an existing team
                </p>
              </button>
            </div>
            {captainDisabled ? (
              <p className="mt-2 border-l-2 border-ink bg-surface px-3 py-2 text-xs text-ink-soft">
                {myCaptainTeam ? (
                  <>
                    You are already the captain of <strong>{myCaptainTeam.name}</strong> in this tournament. Join another team as a <strong>Player</strong>.
                  </>
                ) : (
                  <>
                    This tournament has reached its maximum number of teams. Join an existing team as a <strong>Player</strong>.
                  </>
                )}
              </p>
            ) : null}
          </div>

          {role === "captain" ? (
            <div className="space-y-3.5">
              <div>
                <label htmlFor="captain-team-name" className="block text-xs font-bold text-ink">
                  Team Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="captain-team-name"
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Mumbai Strikers"
                  className="mt-1.5 w-full border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-ink"
                />
              </div>

              <div>
                <label htmlFor="captain-team-city" className="block text-xs font-bold text-ink">
                  City (optional)
                </label>
                <input
                  id="captain-team-city"
                  type="text"
                  value={teamCity}
                  onChange={(e) => setTeamCity(e.target.value)}
                  placeholder="e.g. Mumbai"
                  className="mt-1.5 w-full border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-ink"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-ink">Team Photo / Logo</label>
                <div className="mt-1.5 flex items-center gap-3">
                  {teamPhotoUrl ? (
                    <img
                      src={teamPhotoUrl}
                      alt="Team preview"
                      className="h-14 w-14 border border-line object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center border border-dashed border-line bg-surface text-ink-soft">
                      <Upload className="h-5 w-5" />
                    </div>
                  )}
                  <label className="cursor-pointer rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink transition hover:bg-surface">
                    {teamPhotoUrl ? "Change photo" : "Upload team photo"}
                    <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
                  </label>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="player-team-select" className="block text-xs font-bold text-ink">
                Select Team <span className="text-red-500">*</span>
              </label>
              {loadingTeams ? (
                <div className="mt-2 flex items-center gap-2 text-xs text-ink-soft">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading teams...
                </div>
              ) : availableTeams.length === 0 ? (
                <p className="mt-2 border border-dashed border-line bg-surface p-3 text-xs text-ink-soft">
                  No teams have joined this tournament yet. Switch to <strong>Captain</strong> to register the first team.
                </p>
              ) : (
                <select
                  id="player-team-select"
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="mt-1.5 w-full border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-ink"
                >
                  <option value="">Choose a team...</option>
                  {availableTeams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name} {team.city ? `(${team.city})` : ""}
                      {team.captainName?.trim() ? ` — Captain: ${team.captainName.trim()}` : ""}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {error ? <p className="text-sm font-medium text-red-600">{error}</p> : null}
          {successMessage ? (
            <div className="flex items-center gap-2 border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-2 text-sm font-semibold text-ink-soft transition hover:bg-surface hover:text-ink"
            >
              {successMessage ? "Done" : "Cancel"}
            </button>
            {!successMessage ? (
              <button
                type="submit"
                disabled={submitting || (role === "player" && availableTeams.length === 0)}
                className={buttonStyles({ size: "md", className: "px-5" })}
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {role === "captain" ? "Create Team & Join" : "Join Team"}
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}
