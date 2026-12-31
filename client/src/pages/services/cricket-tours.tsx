import { ArrowRight, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { cloudinaryAssetUrl } from "@/lib/cloudinary";
import { Link } from "react-router-dom";

import { PageHero } from "@/components/layout/page-hero";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { CtaStrip } from "@/components/ui/cta-strip";
import { SectionHeading } from "@/components/ui/section-heading";
import { services } from "@/lib/site-data";
import { EDITORIAL_PHOTOS } from "@/lib/tournament-images";
import { StaggerGroup, StaggerItem } from "@/motion";

const tourSlugs = ["domestic-cricket-tour", "international-cricket-tour"];

const tourImages: Record<string, { src: string; alt: string }> = {
  "domestic-cricket-tour": {
    src: cloudinaryAssetUrl("/images/service-covers/domestic-tour.jpg"),
    alt: "Touring cricket squad resting by the boundary with kit bags and a team bus behind",
  },
  "international-cricket-tour": {
    src: cloudinaryAssetUrl("/images/service-covers/international-tour.jpg"),
    alt: "Cricket squad walking out at an overseas stadium with kit, plane and international flags",
  },
};

export function CricketToursPage() {
  const tours = tourSlugs
    .map((slug) => services.find((service) => service.slug === slug))
    .filter((service): service is NonNullable<typeof service> => Boolean(service));

  return (
    <>
      <PageHero
        eyebrow="Our Services"
        title="Cricket Tours"
        description="Domestic and international cricket tours for clubs, academies, corporate squads and community teams — fixtures, grounds, officials, travel and match-day hospitality handled by one team."
        backgroundImage={EDITORIAL_PHOTOS.overseasTour}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "Our Services", to: "/services" }, { label: "Cricket Tours" }]}
      >
        <Link to="/contact" className={buttonStyles({ variant: "accent", size: "md" })}>
          Plan a cricket tour
          <ArrowRight className="h-4 w-4" />
        </Link>
      </PageHero>

      <section className="bg-surface py-16 lg:py-24">
        <Container>
          <SectionHeading
            eyebrow="Two ways to tour"
            title="Choose your tour. We handle the cricket."
            description="Play on curated turf and floodlit grounds at home, or take the squad overseas for matches against clubs in the UK, UAE, Sri Lanka and Australia."
          />

          <StaggerGroup className="grid gap-6 lg:grid-cols-2">
            {tours.map((tour, index) => {
              const image = tourImages[tour.slug];
              return (
                <StaggerItem key={tour.slug}>
                  <Link
                    to={`/services/${tour.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-all duration-300 hover:-translate-y-1 hover:border-ink/40 hover:shadow-[0_24px_50px_-32px_rgba(10,10,10,0.32)]"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-ink">
                      <img
                        src={image.src}
                        alt={image.alt}
                        loading="lazy"
                        className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                      />
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-transparent"
                      />
                      <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-ink/80 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur-sm">
                        <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                        {index === 0 ? "Within India" : "Overseas"}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col p-6 sm:p-7">
                      <h3 className="font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-ink">
                        {tour.title}
                      </h3>
                      <p className="mt-1.5 text-sm font-semibold text-ink-soft">{tour.tagline}</p>

                      <ul className="mt-4 space-y-2 border-t border-line pt-4">
                        {tour.highlights.slice(0, 3).map((highlight) => (
                          <li key={highlight} className="flex items-start gap-2.5 text-sm text-ink">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                            {highlight}
                          </li>
                        ))}
                      </ul>

                      <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-semibold text-ink">
                        Explore {tour.title}
                        <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </Container>
      </section>

      <CtaStrip
        eyebrow="Choose your tour"
        title="Need help choosing a tour?"
        description="Share your squad size, preferred months and budget — we will suggest the right destination and build the full itinerary."
        primaryLabel="Talk to our team"
        primaryTo="/contact"
        secondaryLabel="All services"
        secondaryTo="/services"
      />
    </>
  );
}
