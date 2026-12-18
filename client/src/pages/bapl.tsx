import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, MapPin, Radio, Trophy, Users } from "lucide-react";
import { Link } from "react-router-dom";

import { PageHero } from "@/components/layout/page-hero";
import { TournamentCard } from "@/components/shared/tournament-card";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { CtaStrip } from "@/components/ui/cta-strip";
import { SectionHeading } from "@/components/ui/section-heading";
import { SkeletonBlock } from "@/components/ui/states";
import { api, type MatchSummary, type Standing, type Team, type Tournament, type Venue } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { toTournamentCard } from "@/lib/mappers";
import { editorialCricketImage } from "@/lib/tournament-images";

export function BaplPage() {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [liveMatches, setLiveMatches] = useState<MatchSummary[]>([]);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([api.tournaments(), api.teams(), api.venues(), api.matches({ status: "live" })])
      .then(([nextTournaments, nextTeams, nextVenues, nextLiveMatches]) => {
        if (!active) return;
        setTournaments(nextTournaments);
        setTeams(nextTeams);
        setVenues(nextVenues);
        setLiveMatches(nextLiveMatches);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const featured = useMemo(
    () =>
      tournaments.find((tournament) => tournament.status === "live") ??
      tournaments.find((tournament) => tournament.status === "upcoming" || tournament.status === "scheduled") ??
      tournaments[0] ??
      null,
    [tournaments],
  );

  useEffect(() => {
    if (!featured) return;
    let active = true;
    api
      .standings(featured.id)
      .then((rows) => {
        if (active) setStandings(rows);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [featured]);

  const activeTournaments = tournaments.filter((tournament) => tournament.status !== "completed").slice(0, 3);
  const liveMatch = liveMatches[0] ?? null;
  const cities = Array.from(
    new Set(
      [...teams.map((team) => team.city), ...venues.map((venue) => venue.city)]
        .filter((city): city is string => Boolean(city && city.trim()))
        .map((city) => city.trim()),
    ),
  ).sort();
  const stats = [
    { value: String(tournaments.length), label: "Tournaments" },
    { value: String(teams.length), label: "Teams" },
    { value: String(cities.length), label: "Cities" },
    { value: String(liveMatches.length), label: "Live now" },
  ];

  return (
    <>
      <PageHero
        eyebrow="BAPL"
        title="The league that keeps cricket moving"
        description="BAPL unites Mumbai maidan clubs, corporate sides and neighbourhood squads with structured season tables and certified operations."
        backgroundImage={editorialCricketImage(1)}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "BAPL" }]}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/bapl/tournaments" className={buttonStyles({ variant: "accent", size: "md" })}>
            Browse tournaments
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/tournaments" className={buttonStyles({ variant: "outline-dark", size: "md" })}>
            Register a team
          </Link>
        </div>

        <div className="mt-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-3.5">
              <p className="font-display text-2xl font-extrabold text-white tabular-nums">{stat.value}</p>
              <p className="mt-0.5 text-xs font-medium text-white/65">{stat.label}</p>
            </div>
          ))}
        </div>
      </PageHero>

      <section className="border-b border-line bg-bg py-14 lg:py-20">
        <Container>
          <SectionHeading
            eyebrow="Season snapshot"
            title="On the field this week"
            description="Track active BAPL fixtures and season points table races across our open and corporate divisions."
            action={
              <Link to="/bapl/tournaments" className={buttonStyles({ variant: "outline", size: "sm" })}>
                All BAPL divisions
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />

          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            {loading ? (
              <SkeletonBlock className="h-[300px]" />
            ) : liveMatch ? (
              <div className="flex flex-col justify-between rounded-2xl bg-ink p-7 text-white sm:p-8">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
                    <Radio className="h-3.5 w-3.5" />
                    Match in Progress
                  </span>
                  <span className="text-xs text-white/60">{formatDateTime(liveMatch.scheduledAt)}</span>
                </div>
                <div className="my-6">
                  <p className="text-xs font-semibold text-white/60">
                    {tournaments.find((t) => t.id === liveMatch.tournamentId)?.name ?? `${liveMatch.format} Fixture`}
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
                    {liveMatch.homeTeamName ?? "Home XI"} vs {liveMatch.awayTeamName ?? "Away XI"}
                  </h3>
                  <p className="mt-2 text-sm text-white/70">
                    {liveMatch.venueName ?? liveMatch.location ?? "Mumbai Turf Venue"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                  <span className="font-display text-sm font-bold text-accent">
                    {liveMatch.resultText ?? "Innings underway"}
                  </span>
                  <Link
                    to="/tournaments"
                    className={buttonStyles({ variant: "outline-dark", size: "sm" })}
                  >
                    Tournament details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl bg-ink p-8 text-center text-white">
                <p className="font-display text-2xl font-bold">No live match right now</p>
                <p className="mt-2 text-sm text-white/60">
                  Browse open and corporate BAPL divisions to view upcoming season dates and enter your squad.
                </p>
                <Link to="/bapl/tournaments" className={buttonStyles({ variant: "accent", size: "sm", className: "mt-5" })}>
                  Browse BAPL tournaments
                </Link>
              </div>
            )}

            <div className="rounded-2xl border border-line bg-white p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-ink">Points table</h3>
                  <p className="mt-0.5 text-xs text-ink-soft">{featured?.name ?? "BAPL Season"}</p>
                </div>
                <Link
                  to={featured ? `/tournaments/${featured.slug}` : "/tournaments"}
                  className="text-xs font-bold text-ink hover:underline"
                >
                  Tournament →
                </Link>
              </div>
              <div className="mt-4 space-y-2.5">
                {standings.length > 0 ? (
                  standings.slice(0, 5).map((row, index) => (
                    <div key={row.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3.5 py-2.5">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-ink text-[11px] font-bold text-accent tabular-nums">
                        {index + 1}
                      </span>
                      <span className="flex-1 text-sm font-semibold text-ink">{row.teamName}</span>
                      <span className="text-xs text-ink-soft tabular-nums">{row.played}P</span>
                      <span className="font-display text-sm font-extrabold text-ink tabular-nums">{row.points} pts</span>
                    </div>
                  ))
                ) : (
                  <p className="rounded-xl bg-surface p-6 text-center text-sm text-ink-soft">No completed matches yet.</p>
                )}
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-b border-line bg-surface py-14 lg:py-20">
        <Container>
          <SectionHeading
            eyebrow="Tournaments"
            title="Active BAPL competitions"
            description="Browse active open and corporate divisions with prize pools and host grounds."
            action={
              <Link to="/bapl/tournaments" className={buttonStyles({ size: "sm" })}>
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="space-y-4">
            {activeTournaments.map((tournament, index) => (
              <TournamentCard key={tournament.id} tournament={toTournamentCard(tournament, index)} />
            ))}
          </div>

          <div className="mt-8 grid gap-4 rounded-2xl border border-line bg-white p-6 sm:grid-cols-3">
            {[
              { icon: Trophy, title: "Prize pools", text: featured?.prizePool ?? "Published per tournament" },
              { icon: Users, title: "Team sizes", text: featured?.maxTeams ? `Up to ${featured.maxTeams} teams` : "Open team entries" },
              { icon: CalendarDays, title: "Formats", text: [...new Set(tournaments.map((t) => t.format))].join(", ") || "T20" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-ink">{item.title}</p>
                    <p className="text-xs text-ink-soft">{item.text}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      <section className="bg-bg py-14 lg:py-20">
        <Container className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <SectionHeading
              eyebrow="Get involved"
              title="Your squad belongs on turf"
              description="Register once, build your squad and compete in BAPL Open or Corporate divisions."
            />
            <div className="flex flex-wrap gap-3">
              <Link to="/tournaments" className={buttonStyles({ size: "md" })}>
                Find a tournament
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/contact" className={buttonStyles({ variant: "outline", size: "md" })}>
                Talk to us
              </Link>
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-6">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-ink">
              <MapPin className="h-4 w-4" />
              Host cities
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {cities.map((city) => (
                <span key={city} className="rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink">
                  {city}
                </span>
              ))}
            </div>
            <p className="mt-5 text-sm leading-relaxed text-ink-soft">
              New grounds and cities join every season. Reach out if your gymkhana or turf club would like to host a leg.
            </p>
          </div>
        </Container>
      </section>

      <CtaStrip
        eyebrow="Partner with BAPL"
        title="Want to host a BAPL leg?"
        description="Grounds, academies and clubs can partner with us to bring a BAPL tournament to their city."
        primaryLabel="Partner with us"
        primaryTo="/contact"
        secondaryLabel="All tournaments"
        secondaryTo="/bapl/tournaments"
      />
    </>
  );
}
