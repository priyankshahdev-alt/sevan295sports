import { useRef } from "react";
import { cloudinaryAssetUrl } from "@/lib/cloudinary";
import { ArrowRight, Building2, MapPin, RadioTower, Trophy, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

import { SectionHeading } from "@/components/home/section-heading";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Reveal, useGsapStagger } from "@/motion";

type CapabilityPillar = {
  number: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  icon: LucideIcon;
  to: string;
};

const pillars: CapabilityPillar[] = [
  {
    number: "01",
    title: "Premium Cricket Tournaments",
    description: "Professionally managed open, corporate and community tournaments with structured formats and fixtures.",
    image: cloudinaryAssetUrl("/images/editorial/premium-cricket-tournament.jpg"),
    imageAlt: "Premium cricket tournament in progress on a curated turf ground",
    icon: Trophy,
    to: "/tournaments",
  },
  {
    number: "02",
    title: "Corporate Sports Tournaments",
    description: "Turnkey corporate sporting events built for engagement, hospitality and team spirit.",
    image: cloudinaryAssetUrl("/images/editorial/corporate-leagues.jpg"),
    imageAlt: "Corporate cricket league teams huddled together before a match",
    icon: Building2,
    to: "/services/corporate-sports-events",
  },
  {
    number: "03",
    title: "End-to-end event services",
    description: "Strategic planning, venue coordination, officiating, hospitality and on-ground execution.",
    image: cloudinaryAssetUrl("/images/editorial/end-to-end-event-services.jpg"),
    imageAlt: "Floodlit cricket ground at sunset with stumps and ball ready for play",
    icon: MapPin,
    to: "/services",
  },
  {
    number: "04",
    title: "Broadcast, digital & sports tech",
    description: "In-house production, digital marketing and technology that extend every event.",
    image: cloudinaryAssetUrl("/images/editorial/broadcast-digital.jpg"),
    imageAlt: "Floodlit cricket stadium prepared for live broadcast production",
    icon: RadioTower,
    to: "/business-verticals",
  },
];

export function WhatWeDo() {
  const gridRef = useRef<HTMLDivElement>(null);
  useGsapStagger(gridRef);

  return (
    <section className="border-b border-line bg-bg py-16 lg:py-24">
      <Container>
        <div className="grid items-end gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SectionHeading
              eyebrow="What We Do"
              title={
                <>
                  Precision Planning. <span className="text-flame-700">Memorable Execution.</span>
                </>
              }
              className="mb-0"
            />
          </div>

          <Reveal delay={0.1} className="space-y-3 text-sm leading-relaxed text-ink-soft sm:text-base lg:col-span-5">
            <p>
              Acticos Sports &amp; Events is a sports management and event experiences company with a core expertise
              in organising world-class cricket tournaments and sporting events.
            </p>
            <p>
              From corporate cricket leagues and large-scale tournaments to in-house broadcasting, digital marketing
              and sports technology, we bring passion, precision and excellence to every experience.
            </p>
          </Reveal>
        </div>

        <div ref={gridRef} className="mt-12 grid gap-6 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Link
                key={pillar.title}
                to={pillar.to}
                data-gsap-stagger
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-all duration-300 ease-out hover:-translate-y-1 hover:border-ink/35 hover:bg-white hover:shadow-[0_18px_40px_-24px_rgba(10,10,10,0.22)]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-ink">
                  <img
                    src={pillar.image}
                    alt={pillar.imageAlt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/65 via-transparent to-transparent"
                  />
                  <span className="absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-xl bg-ink/90 text-accent shadow-sm backdrop-blur-sm transition-transform duration-300 group-hover:scale-105">
                    <Icon className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <span className="absolute bottom-3 right-4 font-display text-xs font-bold tracking-[0.14em] text-white/90 tabular-nums">
                    {pillar.number}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3 className="font-display text-xl font-bold leading-snug tracking-[-0.02em] text-ink transition-colors group-hover:text-ink">
                    {pillar.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{pillar.description}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-xs font-semibold text-ink">
                    Explore capability
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>

        <Reveal delay={0.15} className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-7">
          <p className="text-sm text-ink-soft">
            Need a single discipline or a complete turnkey season managed end to end?
          </p>
          <Link to="/services" className={buttonStyles({ variant: "outline", size: "md" })}>
            View All Services
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
      </Container>
    </section>
  );
}
