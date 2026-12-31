import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { TeamCrest } from "@/components/home/team-crest";
import { PageHero } from "@/components/layout/page-hero";
import { JoinTournamentModal } from "@/components/shared/join-tournament-modal";
import { StickerLogo } from "@/components/shared/sticker-logo";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState, SkeletonBlock } from "@/components/ui/states";
import { useAuth } from "@/lib/auth";
import { api, isOpenTournamentStatus, type Player, type TournamentDetail, type TournamentRegistration } from "@/lib/api";
import { formatDateRange } from "@/lib/format";
import { useSeo } from "@/lib/seo";
import { tournamentImage, tournamentSticker } from "@/lib/tournament-images";

export function TournamentDetailPage() {
  const { slug = "" } = useParams();
  const { user, token } = useAuth();
  const [tournament, setTournament] = useState<TournamentDetail | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [registration, setRegistration] = useState<TournamentRegistration | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [joinModalOpen, setJoinModalOpen] = useState(false);

  useSeo({
    enabled: Boolean(tournament),
    title: tournament?.name,
    description:
      tournament?.description ??
      (tournament
        ? `${tournament.name} cricket tournament by ACTICOS Sports and Events. View format, participating teams, and registration details.`
        : undefined),
    path: `/tournaments/${slug}`,
    image: tournament?.imageUrl ?? undefined,
    type: "article",
    jsonLd: tournament
      ? {
          "@context": "https://schema.org",
          "@type": "SportsEvent",
          name: tournament.name,
          description: tournament.description ?? undefined,
          startDate: tournament.startDate,
          endDate: tournament.endDate,
          eventStatus: "https://schema.org/EventScheduled",
          sport: "Cricket",
          url: `https://acticossportsandevents.com/tournaments/${tournament.slug}`,
          image: tournament.imageUrl ?? undefined,
          location: {
            "@type": "Place",
            name: tournament.venueName ?? tournament.groundName ?? "Mumbai",
            address: tournament.venueCity ?? undefined,
          },
          organizer: {
            "@type": "SportsOrganization",
            name: "ACTICOS Sports and Events",
            url: "https://acticossportsandevents.com/",
          },
        }
      : null,
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setNotice(null);
    setRegistration(null);

    Promise.all([api.tournament(slug), api.players().catch(() => [])])
      .then(([nextTournament, nextPlayers]) => {
        if (!active) return;
        setTournament(nextTournament);
        setPlayers(nextPlayers);
      })
      .catch(() => {
        if (!active) return;
        setTournament(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    if (token) {
      api
        .myTournamentRegistration(token, slug)
        .then((nextRegistration) => {
          if (active) setRegistration(nextRegistration);
        })
        .catch(() => undefined);
    }

    return () => {
      active = false;
    };
  }, [slug, token]);

  const myPlayer = user ? players.find((player) => player.email?.toLowerCase() === user.email.toLowerCase()) : null;
  const myTeamId = myPlayer?.teamId ?? null;
  const alreadyRegistered = Boolean(myTeamId && tournament?.teams.some((team) => team.id === myTeamId));
  const pending = registration?.status === "pending";
  const rejected = registration?.status === "rejected";
  const registered = alreadyRegistered || registration?.status === "approved";
  const registrationClosed = Boolean(tournament && !isOpenTournamentStatus(tournament.status));
  const myCaptainTeam = user
    ? tournament?.teams.find((team) => team.captainName?.trim().toLowerCase() === user.name.trim().toLowerCase())
    : undefined;
  const tournamentFull = Boolean(tournament?.maxTeams && tournament.teams.length >= tournament.maxTeams);

  const handleRegister = async () => {
    if (!token || !tournament || !myTeamId) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await api.registerForTournament(token, tournament.slug, { message: message.trim() || undefined });
      const nextRegistration = await api.myTournamentRegistration(token, tournament.slug).catch(() => null);
      setRegistration(nextRegistration);
      setMessage("");
      setNotice("Registration request sent. An admin will review it shortly.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to send your registration request.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section className="bg-bg py-12">
        <Container className="space-y-6">
          <SkeletonBlock className="h-56" />
          <SkeletonBlock className="h-80" />
        </Container>
      </section>
    );
  }

  if (!tournament) {
    return (
      <section className="bg-bg py-20">
        <Container className="max-w-xl">
          <EmptyState
            title="Tournament details coming soon"
            description="Check the full tournaments directory for active competitions and upcoming schedules."
            action={
              <Link to="/tournaments" className={buttonStyles({ size: "sm" })}>
                Browse tournaments
              </Link>
            }
          />
        </Container>
      </section>
    );
  }

  const specs = [
    { label: "Status", value: tournament.status },
    { label: "Format", value: tournament.format },
    { label: "Ball type", value: tournament.ballType },
    { label: "Overs per match", value: `${tournament.oversPerMatch} overs` },
    { label: "Max teams", value: tournament.maxTeams ? String(tournament.maxTeams) : "Open" },
    { label: "Prize pool", value: tournament.prizePool ?? "To be announced" },
    { label: "Dates", value: tournament.durationLabel ?? formatDateRange(tournament.startDate, tournament.endDate) },
    { label: "Venue", value: [tournament.venueName ?? tournament.groundName ?? "Venue TBA", tournament.venueCity].filter(Boolean).join(", ") },
  ];
  const tournamentLogo = tournament.imageUrl || tournamentSticker(tournament.slug, tournament.name);

  return (
    <>
      <PageHero
        eyebrow={tournament.tournamentType ?? "Tournament"}
        title={tournament.name}
        description={tournament.description ?? "Competition specifications, participating squads, and entry details."}
        titleClassName="text-[32px] leading-[1.06] sm:text-[42px] lg:text-[46px] lg:whitespace-nowrap"
        backgroundImage={tournamentImage(tournament.slug, tournament.name)}
        breadcrumb={[
          { label: "Home", to: "/" },
          { label: "Tournaments", to: "/tournaments" },
          { label: tournament.name },
        ]}
        aside={
          tournamentLogo ? (
            <StickerLogo
              src={tournamentLogo}
              alt={`${tournament.name} logo`}
              removeBackground={Boolean(tournament.imageUrl)}
            />
          ) : undefined
        }
      />

      <section className="bg-bg py-14 lg:py-20">
        <Container className="grid gap-12 lg:grid-cols-[1.55fr_1fr] lg:items-start">
          <div className="space-y-14">
            <div>
              <h2 className="font-display text-2xl font-bold text-ink">Tournament specifications</h2>
              <dl className="mt-6 divide-y divide-line border-y border-line">
                {specs.map((item) => (
                  <div key={item.label} className="grid grid-cols-[1fr_1.4fr] gap-4 py-4 text-sm">
                    <dt className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                      {item.label}
                    </dt>
                    <dd className="font-semibold text-ink">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-3 border-b border-line pb-4">
                <h2 className="font-display text-2xl font-bold text-ink">Participating squads</h2>
                <span className="font-display text-sm font-bold text-ink-soft tabular-nums">
                  {tournament.teams.length}
                  {tournament.maxTeams ? ` / ${tournament.maxTeams}` : ""}
                </span>
              </div>

              {tournament.teams.length > 0 ? (
                <div className="divide-y divide-line border-b border-line">
                  {tournament.teams.map((team, index) => (
                    <div key={team.id} className="flex items-center gap-4 py-4">
                      {team.logoUrl ? (
                        <img
                          src={team.logoUrl}
                          alt={`${team.name} logo`}
                          loading="lazy"
                          className="h-10 w-9 shrink-0 object-contain"
                        />
                      ) : (
                        <TeamCrest
                          name={team.name}
                          short={team.shortName}
                          tone={index % 2 === 0 ? "gold" : "navy"}
                          className="h-10 w-9 shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-base font-bold text-ink">{team.name}</p>
                        <p className="truncate text-xs text-ink-soft">{team.city}</p>
                      </div>
                      {team.id === myTeamId ? (
                        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink">
                          Your team
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="border-b border-line py-8 text-sm text-ink-soft">
                  No teams registered yet. Enter as Captain to create the first squad.
                </p>
              )}
            </div>
          </div>

          <aside className="space-y-6 border-t border-line pt-8 lg:sticky lg:top-24 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Entry</p>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-ink">Team registration</h2>

              {!user ? (
                <>
                  <p className="mt-2 text-sm text-ink-soft">Sign in with your player account to register your squad.</p>
                  <Link to="/login" className={buttonStyles({ size: "md", className: "mt-5 w-full justify-center" })}>
                    Sign in to register
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link to="/register" className="mt-3 block text-center text-sm font-semibold text-ink hover:underline">
                    Create an account
                  </Link>
                </>
              ) : !myTeamId ? (
                <>
                  <p className="mt-2 text-sm text-ink-soft">
                    {myCaptainTeam
                      ? `You are already the captain of ${myCaptainTeam.name} in this tournament. Join another squad as a Player.`
                      : tournamentFull
                        ? "This tournament is full. Join an existing squad as a Player."
                        : "Join as a Captain (create your team) or as a Player (join an existing squad)."}
                  </p>
                  <button
                    type="button"
                    onClick={() => setJoinModalOpen(true)}
                    disabled={registrationClosed}
                    className={buttonStyles({ variant: "accent", size: "md", className: "mt-5 w-full justify-center" })}
                  >
                    Join Tournament
                  </button>
                </>
              ) : registered ? (
                <div className="mt-4 border-l-2 border-ink bg-surface p-4 text-sm text-ink">
                  <p className="inline-flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4" />
                    Your team is registered
                  </p>
                  <p className="mt-1 text-ink-soft">Entered in this tournament with {myPlayer?.teamName}.</p>
                </div>
              ) : pending ? (
                <div className="mt-4 border-l-2 border-amber-500 bg-amber-50 p-4 text-sm text-amber-900">
                  <p className="font-semibold">Registration pending approval</p>
                  <p className="mt-1 text-amber-800">An admin will review your request for {myPlayer?.teamName}.</p>
                </div>
              ) : rejected ? (
                <div className="mt-4 border-l-2 border-red-500 bg-red-50 p-4 text-sm text-red-700">
                  <p className="font-semibold">Registration was not approved</p>
                  {registration?.adminNote ? <p className="mt-1">{registration.adminNote}</p> : null}
                  <Link to="/contact" className="mt-3 inline-flex font-semibold text-red-800 underline">
                    Contact the organisers
                  </Link>
                </div>
              ) : registrationClosed ? (
                <p className="mt-2 text-sm text-ink-soft">Registration is closed for this tournament.</p>
              ) : (
                <>
                  <p className="mt-2 text-sm text-ink-soft">
                    Register <span className="font-semibold text-ink">{myPlayer?.teamName}</span> for this tournament.
                  </p>
                  <label htmlFor="registration-message" className="mt-4 block text-xs font-bold text-ink">
                    Message to organisers (optional)
                  </label>
                  <textarea
                    id="registration-message"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    rows={3}
                    maxLength={1000}
                    className="mt-1.5 w-full border border-line bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-ink focus:bg-white"
                    placeholder="Any note for the tournament team"
                  />
                  <button
                    type="button"
                    onClick={handleRegister}
                    disabled={submitting}
                    className={buttonStyles({ size: "md", className: "mt-3 w-full justify-center" })}
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                    Send registration request
                  </button>
                </>
              )}

              {notice ? <p className="mt-3 text-sm font-medium text-emerald-700">{notice}</p> : null}
              {error ? <p className="mt-3 text-sm font-medium text-red-600">{error}</p> : null}
            </div>

            <Link to="/tournaments" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:underline">
              <ArrowLeft className="h-4 w-4" />
              All tournaments
            </Link>
          </aside>
        </Container>
      </section>

      <JoinTournamentModal
        open={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
        tournament={tournament ? { id: tournament.id, slug: tournament.slug, name: tournament.name, maxTeams: tournament.maxTeams, teams: tournament.teams } : null}
        onSuccess={(result) => {
          setNotice(
            result.role === "captain"
              ? `Registered successfully! Team "${result.team.name}" is now entered in ${tournament?.name ?? "this tournament"}.`
              : `Registered successfully! You have joined "${result.team.name}".`,
          );
          Promise.all([api.tournament(slug), api.players()])
            .then(([nextTournament, nextPlayers]) => {
              setTournament(nextTournament);
              setPlayers(nextPlayers);
            })
            .catch(() => undefined);
        }}
      />
    </>
  );
}
