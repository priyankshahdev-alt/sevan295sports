import type { Tournament as ApiTournament } from "@/lib/api";
import { formatDateRange } from "@/lib/format";
import type { Tournament as CardTournament } from "@/lib/site-data";

const artVariants: CardTournament["art"][] = ["summer", "champions", "winter"];

const statusMap: Record<string, CardTournament["status"]> = {
  upcoming: "Upcoming",
  scheduled: "Scheduled",
  live: "Live",
  completed: "Completed",
};

export function toTournamentCard(tournament: ApiTournament, index = 0): CardTournament {
  return {
    id: tournament.id,
    slug: tournament.slug,
    name: tournament.name,
    dateRange: tournament.durationLabel ?? formatDateRange(tournament.startDate, tournament.endDate),
    city: tournament.venueCity ?? tournament.groundName ?? "India",
    art: artVariants[index % artVariants.length],
    status: statusMap[tournament.status] ?? "Upcoming",
    teams: tournament.maxTeams ?? 0,
    format: tournament.format,
    prize: tournament.prizePool ?? "Prize TBA",
    imageUrl: tournament.imageUrl ?? null,
  };
}
