import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";

import { SectionHeading } from "@/components/home/section-heading";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { businessEventServices, services } from "@/lib/site-data";
import { EDITORIAL_PHOTOS } from "@/lib/tournament-images";
import { cn } from "@/lib/utils";
import { EASE_EDITORIAL, Reveal } from "@/motion";

const divisionPhotos: Record<string, { src: string; alt: string }> = {
  "corporate-sports-events": {
    src: EDITORIAL_PHOTOS.corporateCricket,
    alt: "Corporate cricket tournament players in team huddle",
  },
  "community-sports-events": {
    src: EDITORIAL_PHOTOS.tournamentPlanning,
    alt: "Residential and community league cricket match on a curated turf field",
  },
  "international-cricket-tour": {
    src: EDITORIAL_PHOTOS.overseasTour,
    alt: "Touring cricket squad walking toward pavilion at an international ground",
  },
  "domestic-cricket-tour": {
    src: EDITORIAL_PHOTOS.venueOperations,
    alt: "Prepared cricket pitch stumps and match ball ready for domestic competition",
  },
};

const eventDivisionSlugs = [
  "corporate-sports-events",
  "international-cricket-tour",
  "domestic-cricket-tour",
];

export function WhatWeDeliver() {
  const [activeIndex, setActiveIndex] = useState(0);
  const coreDivisions = eventDivisionSlugs
    .map((slug) => services.find((service) => service.slug === slug))
    .filter((service): service is NonNullable<typeof service> => Boolean(service))
    .map((service) => ({
      slug: service.slug,
      title: service.title,
      tagline: service.tagline,
      description: service.description,
      highlights: service.highlights,
      to: `/services/${service.slug}`,
      photo: divisionPhotos[service.slug],
    }));
  const businessEventDivisions = businessEventServices.map((service) => ({
    slug: service.slug,
    title: service.title,
    tagline: service.tagline,
    description: service.description,
    highlights: service.highlights,
    to: `/services/business-events#${service.slug}`,
    photo: { src: service.image, alt: service.imageAlt },
  }));
  const eventServices = [...coreDivisions, ...businessEventDivisions];
  const activeService = eventServices[activeIndex] ?? eventServices[0];
  const activePhoto = activeService.photo ?? {
    src: EDITORIAL_PHOTOS.heroStadium,
    alt: activeService.title,
  };

  return (
    <section className="border-b border-white/10 bg-ink py-16 text-white lg:py-24">
      <Container>
        <SectionHeading
          dark
          eyebrow="Event Divisions"
          title="Every format, delivered with structure"
          description="From turnkey corporate festivals and society leagues to curated domestic and overseas cricket tours."
          action={
            <Link to="/services" className={buttonStyles({ variant: "outline-dark", size: "md" })}>
              Explore Services
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />

        <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
          <Reveal className="divide-y divide-white/12 border-y border-white/12 lg:col-span-6">
            {eventServices.map((service, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={service.slug}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  onClick={() => setActiveIndex(idx)}
                  className={cn(
                    "group relative flex w-full items-start gap-5 px-4 py-5 text-left transition-colors sm:py-6",
                    selected ? "bg-white/[0.05]" : "hover:bg-white/[0.025]",
                  )}
                >
                  {selected ? (
                    <motion.span
                      layoutId="home-division-indicator"
                      transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
                      className="absolute inset-y-0 left-0 w-[3px] bg-accent"
                    />
                  ) : null}

                  <span
                    className={cn(
                      "mt-0.5 font-display text-sm font-bold tracking-[0.12em] tabular-nums transition-colors",
                      selected ? "text-accent" : "text-white/45 group-hover:text-white/75",
                    )}
                  >
                    0{idx + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <h3
                      className={cn(
                        "font-display text-xl font-bold tracking-[-0.02em] transition-colors sm:text-2xl",
                        selected ? "text-white" : "text-white/75 group-hover:text-white",
                      )}
                    >
                      {service.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-white/65">{service.tagline}</p>
                  </div>

                  <ArrowUpRight
                    className={cn(
                      "mt-1 h-4 w-4 shrink-0 transition-all duration-200",
                      selected
                        ? "translate-x-0.5 -translate-y-0.5 text-accent"
                        : "text-white/35 group-hover:text-white/75",
                    )}
                  />
                </button>
              );
            })}
          </Reveal>

          <div className="lg:col-span-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeService.slug}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
                className="overflow-hidden rounded-2xl border border-white/12 bg-white/[0.03]"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-ink">
                  <img
                    src={activePhoto.src}
                    alt={activePhoto.alt}
                    className="h-full w-full object-cover"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent"
                  />
                  <div className="absolute bottom-4 left-5 right-5">
                    <p className="text-xs font-semibold text-accent">
                      0{activeIndex + 1} · {activeService.title}
                    </p>
                  </div>
                </div>

                <div className="p-6">
                  <p className="text-sm leading-relaxed text-white/80">
                    {activeService.description}
                  </p>

                  <ul className="mt-5 space-y-2 border-t border-white/10 pt-4">
                    {activeService.highlights.slice(0, 3).map((highlight) => (
                      <li key={highlight} className="flex items-start gap-2.5 text-sm text-white/85">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                        <span>{highlight}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Link
                      to={activeService.to}
                      className={buttonStyles({ variant: "accent", size: "md" })}
                    >
                      View Program
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/contact"
                      className={buttonStyles({ variant: "outline-dark", size: "md" })}
                    >
                      Request Proposal
                    </Link>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </Container>
    </section>
  );
}
