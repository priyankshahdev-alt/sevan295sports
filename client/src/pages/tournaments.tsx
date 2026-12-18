import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";

import { PageHero } from "@/components/layout/page-hero";
import { TournamentCard } from "@/components/shared/tournament-card";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { CtaStrip } from "@/components/ui/cta-strip";
import { EmptyState, SkeletonBlock } from "@/components/ui/states";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import { api, type Tournament as ApiTournament } from "@/lib/api";
import { toTournamentCard } from "@/lib/mappers";
import { editorialCricketImage } from "@/lib/tournament-images";

type Filter = "all" | "upcoming" | "completed";

export function TournamentsPage() {
  const [items, setItems] = useState<ApiTournament[]>([]);
  const [active, setActive] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const load = () => {
      setLoading(true);
      api
        .tournaments()
        .then((data) => {
          if (alive) setItems(data);
        })
        .catch(() => {
          if (alive) setItems([]);
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    };
    load();
    window.addEventListener("acticos:data-updated", load);
    window.addEventListener("focus", load);
    return () => {
      alive = false;
      window.removeEventListener("acticos:data-updated", load);
      window.removeEventListener("focus", load);
    };
  }, []);

  const filterTabs: TabItem<Filter>[] = useMemo(
    () => [
      { id: "all", label: "All", count: items.length },
      {
        id: "upcoming",
        label: "Upcoming",
        count: items.filter((i) => i.status === "upcoming" || i.status === "scheduled").length,
      },
      { id: "completed", label: "Completed", count: items.filter((i) => i.status === "completed").length },
    ],
    [items],
  );

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter((tournament) => {
      const matchesStatus =
        active === "all" ||
        tournament.status === active ||
        (active === "upcoming" && tournament.status === "scheduled");
      const matchesQuery =
        !term ||
        tournament.name.toLowerCase().includes(term) ||
        (tournament.venueCity ?? "").toLowerCase().includes(term) ||
        (tournament.groundName ?? "").toLowerCase().includes(term);
      return matchesStatus && matchesQuery;
    });
  }, [active, items, query]);

  return (
    <>
      <PageHero
        eyebrow="Competitions"
        title="Tournaments"
        description="Open club leagues, floodlight tournaments, and corporate cricket series across Mumbai and India."
        backgroundImage={editorialCricketImage(4)}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "Tournaments" }]}
      />

      <section className="bg-bg py-14 lg:py-20">
        <Container>
          <div className="mb-10 flex flex-col gap-4 border-b border-line pb-6 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              items={filterTabs}
              value={active}
              onChange={setActive}
              variant="underline"
              layoutId="tournaments-filter-tabs"
              className="border-b-0"
            />

            <div className="relative w-full lg:w-80">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search tournament or ground"
                aria-label="Search tournaments"
                className="h-11 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink outline-none transition placeholder:text-ink-soft/70 focus:border-ink focus:bg-white"
              />
            </div>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[0, 1, 2, 3].map((i) => (
                <SkeletonBlock key={i} className="h-32 rounded-2xl" />
              ))}
            </div>
          ) : visible.length > 0 ? (
            <div className="space-y-4">
              {visible.map((tournament, index) => (
                <TournamentCard key={tournament.id} tournament={toTournamentCard(tournament, index)} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No tournaments found"
              description={
                items.length === 0
                  ? "No tournaments have been published yet."
                  : "Try switching the status tab or clearing your search filter."
              }
              action={
                items.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActive("all");
                      setQuery("");
                    }}
                    className={buttonStyles({ variant: "outline", size: "sm" })}
                  >
                    Reset filters
                  </button>
                ) : undefined
              }
            />
          )}
        </Container>
      </section>

      <CtaStrip
        eyebrow="Tournament operations"
        title="Want your tournament managed end to end?"
        description="Run your open club or corporate competition with structured fixtures, curated turf grounds, and certified officials."
        primaryLabel="Talk to our team"
        primaryTo="/contact"
        secondaryLabel="BAPL tournaments"
        secondaryTo="/bapl/tournaments"
      />
    </>
  );
}
