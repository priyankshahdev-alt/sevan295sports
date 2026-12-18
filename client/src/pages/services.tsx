import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  ClipboardList,
  Compass,
  HeartHandshake,
  MapPin,
  Plane,
  PlayCircle,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";

import { PageHero } from "@/components/layout/page-hero";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { CtaStrip } from "@/components/ui/cta-strip";
import { SectionHeading } from "@/components/ui/section-heading";
import { processSteps, services } from "@/lib/site-data";
import { type Tone } from "@/lib/tone";
import { editorialCricketImage } from "@/lib/tournament-images";
import { StaggerGroup, StaggerItem } from "@/motion";

const serviceMeta: Record<string, { icon: LucideIcon; tone: Tone }> = {
  "corporate-sports-events": { icon: Building2, tone: "flame" },
  "community-sports-events": { icon: Users, tone: "emerald" },
  "international-cricket-tour": { icon: Plane, tone: "sky" },
  "domestic-cricket-tour": { icon: MapPin, tone: "amber" },
  "donate-your-gear": { icon: HeartHandshake, tone: "emerald" },
  "business-events": { icon: Briefcase, tone: "flame" },
};

const processStepIcons: LucideIcon[] = [Compass, ClipboardList, PlayCircle, Award];

export function ServicesPage() {
  return (
    <>
      <PageHero
        eyebrow="What We Do"
        title="Our Services"
        description="End-to-end cricket event operations — from fixture scheduling and ground management to match-day delivery."
        backgroundImage={editorialCricketImage(2)}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "Our Services" }]}
      >
        <Link to="/contact" className={buttonStyles({ variant: "accent", size: "md" })}>
          Plan with our team
          <ArrowRight className="h-4 w-4" />
        </Link>
      </PageHero>

      <section className="bg-surface py-14 lg:py-20">
        <Container>
          <SectionHeading
            eyebrow="Service lines"
            title={
              <>
                Built around how cricket <span className="text-flame-700">actually runs</span>
              </>
            }
            description="Choose a single discipline or hand over the entire season — officiating, grounds, production and broadcast. Our Donate Your Gear programme turns unused kit into opportunity."
          />

          <StaggerGroup className="mt-12 space-y-6">
            {services.map((service, index) => {
              const meta = serviceMeta[service.slug] ?? {
                icon: Building2,
                tone: "amber" as Tone,
              };
              const Icon = meta.icon;
              const cover = service.image ?? editorialCricketImage(index + 1);
              const label = service.slug === "donate-your-gear" ? "Programme" : "Division";

              return (
                <StaggerItem key={service.slug}>
                  <article className="group grid overflow-hidden rounded-2xl border border-line bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-ink/40 hover:shadow-[0_24px_50px_-32px_rgba(10,10,10,0.32)] md:grid-cols-[280px_minmax(0,1fr)]">
                    <div className="relative aspect-[16/10] overflow-hidden bg-ink md:aspect-auto md:h-full md:min-h-[330px]">
                      <img
                        src={cover}
                        alt={service.imageAlt ?? service.title}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                      />
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-transparent"
                      />
                      <span className="absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-xl bg-ink/85 text-accent backdrop-blur-sm">
                        <Icon className="h-5 w-5" strokeWidth={1.8} />
                      </span>
                      <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-ink/80 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur-sm">
                        <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                        {`0${index + 1}`} · {label}
                      </span>
                    </div>

                    <div className="flex min-w-0 flex-col p-6 sm:p-7">
                      <div>
                        <h3 className="font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-ink">
                          {service.title}
                        </h3>
                        <p className="mt-1.5 text-sm font-semibold text-ink-soft">{service.tagline}</p>
                      </div>

                      <p className="mt-3 text-sm leading-relaxed text-ink-soft">{service.description}</p>

                      <ul className="mt-5 grid gap-2 border-t border-line pt-4 sm:grid-cols-2">
                        {service.highlights.slice(0, 4).map((highlight) => (
                          <li key={highlight} className="flex items-start gap-2.5 text-sm text-ink">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                            {highlight}
                          </li>
                        ))}
                      </ul>

                      <div className="mt-6 mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                        <span className="text-xs font-medium text-ink-soft">
                          {service.highlights.length} inclusions · {label}
                        </span>
                        <Link to={`/services/${service.slug}`} className={buttonStyles({ size: "sm" })}>
                          View details
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </article>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </Container>
      </section>

      <section className="border-t border-line bg-white py-14 lg:py-20">
        <Container>
          <SectionHeading
            eyebrow="How we work"
            title="A simple, reliable process"
            description="Clear timelines and dedicated match-day captains from initial brief to trophy presentation."
            align="center"
          />
          <div className="overflow-hidden rounded-2xl border border-line bg-white">
            <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              {processSteps.map((step, index) => {
                const Icon = processStepIcons[index % processStepIcons.length];
                return (
                  <div
                    key={step.title}
                    className="group flex flex-col justify-between p-6 transition-colors hover:bg-surface"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 rounded-md bg-ink px-2.5 py-1 text-[11px] font-bold tracking-[0.12em] text-accent">
                          Step 0{index + 1}
                        </span>
                        <span className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface text-ink">
                          <Icon className="h-4 w-4" strokeWidth={1.8} />
                        </span>
                      </div>
                      <h3 className="mt-5 font-display text-lg font-bold tracking-[-0.02em] text-ink">
                        {step.title}
                      </h3>
                      <p className="mt-2 text-xs leading-6 text-ink-soft">{step.description}</p>
                    </div>
                    <div className="mt-5 h-0.5 w-8 rounded-full bg-line transition-all duration-200 group-hover:w-14 group-hover:bg-ink" />
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-line bg-surface p-6 sm:flex-row sm:items-center">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
              <Sparkles className="h-4 w-4 text-ink" />
              Every tournament package includes structured fixtures, public schedules, team registration and match-day operations.
            </p>
            <Link to="/contact" className={buttonStyles({ size: "md" })}>
              Get a quote
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </Container>
      </section>

      <CtaStrip
        eyebrow="Plan your season"
        title="Need a custom tournament plan?"
        description="Mix and match services, plan a tour or ask our operations desk to run your entire season end to end."
        primaryLabel="Contact our team"
        primaryTo="/contact"
        secondaryLabel="See BAPL"
        secondaryTo="/bapl"
      />
    </>
  );
}
