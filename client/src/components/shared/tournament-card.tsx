import { useState } from "react";
import { ArrowUpRight, CalendarDays, MapPin, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";

import { TeamCrest } from "@/components/home/team-crest";
import type { Tournament } from "@/lib/site-data";
import { tournamentSticker } from "@/lib/tournament-images";
import { cn } from "@/lib/utils";

export function TournamentCard({ tournament, className }: { tournament: Tournament; className?: string }) {
  const matchedSticker = tournament.imageUrl || tournamentSticker(tournament.slug, tournament.name);
  const [stickerFailed, setStickerFailed] = useState(false);

  const initials = tournament.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <Link
      to={`/tournaments/${tournament.slug}`}
      className={cn(
        "group grid items-center gap-6 rounded-2xl border border-line bg-white p-6 text-ink transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-ink/35 hover:shadow-[0_18px_40px_-24px_rgba(10,10,10,0.18)] lg:grid-cols-12 lg:p-7",
        className,
      )}
    >
      <div className="flex items-center justify-center lg:col-span-2">
        {matchedSticker && !stickerFailed ? (
          <img
            src={matchedSticker}
            alt={`${tournament.name} emblem`}
            loading="lazy"
            onError={() => setStickerFailed(true)}
            className="h-24 w-24 object-contain drop-shadow-[0_8px_18px_rgba(10,10,10,0.16)] transition-transform duration-300 ease-out group-hover:scale-105 group-hover:-rotate-1 sm:h-28 sm:w-28"
          />
        ) : (
          <TeamCrest
            name={tournament.name}
            short={initials || "AC"}
            tone="gold"
            className="h-24 w-20 drop-shadow-[0_8px_16px_rgba(10,10,10,0.14)] transition-transform duration-300 ease-out group-hover:scale-105"
          />
        )}
      </div>

      <div className="min-w-0 lg:col-span-7">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-soft">
          <span className="inline-flex items-center gap-1.5 text-ink">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                tournament.status === "Live"
                  ? "bg-accent"
                  : tournament.status === "Upcoming" || tournament.status === "Scheduled"
                    ? "bg-ink"
                    : "bg-ink-soft/45",
              )}
              aria-hidden
            />
            {tournament.status}
          </span>
          <span aria-hidden>·</span>
          <span>{tournament.format}</span>
        </div>

        <h3 className="mt-2 font-display text-2xl font-bold leading-snug tracking-[-0.02em] text-ink transition-colors group-hover:underline">
          {tournament.name}
        </h3>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-ink-soft sm:text-sm">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-ink-soft" />
            {tournament.city}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-ink-soft" />
            {tournament.dateRange}
          </span>
          {tournament.teams > 0 ? (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Users className="h-3.5 w-3.5 text-ink-soft" />
              {tournament.teams} teams
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-line pt-4 lg:col-span-3 lg:justify-end lg:border-t-0 lg:pt-0">
        <div className="lg:text-right">
          <p className="inline-flex items-center gap-1 text-xs font-medium text-ink-soft lg:justify-end">
            <Trophy className="h-3.5 w-3.5 text-ink-soft" />
            Prize Pool
          </p>
          <p className="mt-0.5 font-display text-base font-extrabold text-ink tabular-nums">{tournament.prize}</p>
        </div>
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line text-ink transition-all duration-200 group-hover:border-ink group-hover:bg-accent">
          <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>
    </Link>
  );
}
