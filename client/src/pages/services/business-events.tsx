import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileCheck2,
  PlayCircle,
  type LucideIcon,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { PageHero } from "@/components/layout/page-hero";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { CtaStrip } from "@/components/ui/cta-strip";
import { SectionHeading } from "@/components/ui/section-heading";
import { useSeo } from "@/lib/seo";
import { businessEventServices } from "@/lib/site-data";
import { cn } from "@/lib/utils";
import { EASE_EDITORIAL, Reveal, StaggerGroup, StaggerItem } from "@/motion";

const capabilityBand = [
  {
    title: "Meetings & Offsites",
    description: "Board meetings, leadership summits, sales meets and corporate offsites.",
  },
  {
    title: "Incentive Travel & Experiences",
    description: "Reward travel, curated destination experiences and group hospitality.",
  },
  {
    title: "Conference & Summit Management",
    description: "Delegate management, stage production, AV, branding and live operations.",
  },
  {
    title: "Exhibition & Expo Management",
    description: "Exhibition planning, booth coordination, exhibitor support and logistics.",
  },
];

const deliverySteps: { title: string; description: string; icon: LucideIcon }[] = [
  {
    title: "Brief & objectives",
    description: "We align on your audience, outcomes, guest count, dates and budget before proposing a direction.",
    icon: Compass,
  },
  {
    title: "Design & proposal",
    description: "Venue shortlist, production plan, hospitality and a transparent cost sheet — all in one proposal.",
    icon: ClipboardList,
  },
  {
    title: "Production & coordination",
    description: "Vendors, travel, registrations, branding, AV and rehearsals are locked in ahead of the event.",
    icon: FileCheck2,
  },
  {
    title: "On-ground delivery",
    description: "A dedicated event captain and crew run every moment, followed by a concise post-event report.",
    icon: PlayCircle,
  },
];

export function BusinessEventsPage() {
  const location = useLocation();
  const [activeIndex, setActiveIndex] = useState(0);

  useSeo({
    title: "Business Events — Corporate Meetings, Incentive Travel, Conferences & Exhibitions",
    description:
      "ACTICOS plans and delivers corporate meetings, business events, incentive travel, conference management and exhibition event management across India and overseas.",
    path: "/services/business-events",
    image: businessEventServices[0]?.image,
  });

  useEffect(() => {
    if (!location.hash) return;
    const slug = decodeURIComponent(location.hash.replace("#", ""));
    const index = businessEventServices.findIndex((service) => service.slug === slug);
    if (index < 0) return;
    setActiveIndex(index);
    const timer = window.setTimeout(() => {
      document.getElementById(slug)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 140);
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  const activeService = businessEventServices[activeIndex] ?? businessEventServices[0];

  return (
    <>
      <PageHero
        eyebrow="Our Services"
        title="Business Events"
        description="Corporate meetings, incentive travel, conferences and exhibitions — planned, produced and executed end to end by one accountable team."
        backgroundImage={businessEventServices[0]?.image}
        breadcrumb={[
          { label: "Home", to: "/" },
          { label: "Our Services", to: "/services" },
          { label: "Business Events" },
        ]}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/contact"
            className={buttonStyles({ variant: "accent", size: "md", className: "w-full justify-center sm:w-auto" })}
          >
            Plan your business event
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href="#capabilities"
            className={buttonStyles({ variant: "outline-dark", size: "md", className: "w-full justify-center sm:w-auto" })}
          >
            Explore all four
          </a>
        </div>
      </PageHero>

      <section className="border-b border-white/10 bg-ink" aria-label="Business event capabilities">
        <Container className="px-0 sm:px-0 lg:px-0">
          <ul className="grid gap-px border-t border-white/10 bg-white/15 sm:grid-cols-2 lg:grid-cols-4">
            {capabilityBand.map((item, index) => (
              <li key={item.title} className="bg-ink px-5 py-5 transition-colors duration-300 hover:bg-[#121210] sm:px-6">
                <p className="font-display text-xs font-bold tracking-[0.14em] text-accent tabular-nums">
                  0{index + 1}
                </p>
                <p className="mt-2 font-display text-lg font-bold leading-tight tracking-[-0.02em] text-white">
                  {item.title}
                </p>
                <p className="mt-1.5 text-[11px] leading-[1.6] text-white/60">{item.description}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section id="capabilities" className="scroll-mt-24 border-b border-white/10 bg-ink py-16 text-white lg:py-24">
        <Container>
          <SectionHeading
            dark
            eyebrow="Four specialist service lines"
            title="Every business event, delivered with structure"
            description="From boardroom to exhibition hall — choose a single discipline or hand the entire programme to our operations desk."
            action={
              <Link to="/contact" className={buttonStyles({ variant: "outline-dark", size: "md" })}>
                Request a proposal
                <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />

          <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
            <Reveal className="divide-y divide-white/12 border-y border-white/12 lg:col-span-5">
              {businessEventServices.map((service, index) => {
                const selected = index === activeIndex;
                return (
                  <button
                    key={service.slug}
                    id={service.slug}
                    type="button"
                    aria-pressed={selected}
                    aria-controls="business-event-panel"
                    onMouseEnter={() => setActiveIndex(index)}
                    onFocus={() => setActiveIndex(index)}
                    onClick={() => setActiveIndex(index)}
                    className={cn(
                      "group relative flex w-full scroll-mt-28 items-start gap-5 px-4 py-6 text-left transition-colors",
                      selected ? "bg-white/[0.05]" : "hover:bg-white/[0.025]",
                    )}
                  >
                    {selected ? (
                      <motion.span
                        layoutId="business-event-indicator"
                        transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
                        className="absolute inset-y-0 left-0 w-[3px] bg-accent"
                      />
                    ) : null}

                    <span
                      className={cn(
                        "mt-1 font-display text-sm font-bold tracking-[0.12em] tabular-nums transition-colors",
                        selected ? "text-accent" : "text-white/45 group-hover:text-white/75",
                      )}
                    >
                      0{index + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <h3
                        className={cn(
                          "font-display text-xl font-bold leading-tight tracking-[-0.02em] transition-colors sm:text-2xl",
                          selected ? "text-white" : "text-white/75 group-hover:text-white",
                        )}
                      >
                        {service.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-white/65">{service.tagline}</p>
                    </div>

                    <ArrowUpRight
                      className={cn(
                        "mt-1.5 h-4 w-4 shrink-0 transition-all duration-200",
                        selected
                          ? "translate-x-0.5 -translate-y-0.5 text-accent"
                          : "text-white/35 group-hover:text-white/75",
                      )}
                    />
                  </button>
                );
              })}
            </Reveal>

            <div id="business-event-panel" className="lg:col-span-7" aria-live="polite">
              <div className="overflow-hidden rounded-2xl border border-white/12 bg-white/[0.03]">
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-ink">
                  {businessEventServices.map((service, index) => (
                    <img
                      key={service.slug}
                      src={service.image}
                      alt={index === activeIndex ? service.imageAlt : ""}
                      aria-hidden={index !== activeIndex}
                      loading={index === 0 ? "eager" : "lazy"}
                      className={cn(
                        "absolute inset-0 h-full w-full object-cover transition-all duration-700 ease-out",
                        index === activeIndex ? "scale-100 opacity-100" : "scale-[1.03] opacity-0",
                      )}
                    />
                  ))}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent"
                  />
                  <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4">
                    <p className="text-xs font-semibold text-accent">
                      0{activeIndex + 1} · {activeService.title}
                    </p>
                    <span className="hidden rounded-full border border-white/20 bg-ink/60 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/75 backdrop-blur-sm sm:inline-flex">
                      {activeService.shortTitle}
                    </span>
                  </div>
                </div>

                <div className="p-6 sm:p-7">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activeService.slug}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                    >
                      <h3 className="font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-white">
                        {activeService.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-[15px]">
                        {activeService.description}
                      </p>

                      <ul className="mt-6 grid gap-x-6 gap-y-2.5 border-t border-white/10 pt-5 sm:grid-cols-2">
                        {activeService.highlights.map((highlight) => (
                          <li key={highlight} className="flex items-start gap-2.5 text-sm text-white/85">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                            <span>{highlight}</span>
                          </li>
                        ))}
                      </ul>
                    </motion.div>
                  </AnimatePresence>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <Link
                      to="/contact"
                      className={buttonStyles({ variant: "accent", size: "md" })}
                    >
                      Request a proposal
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to="/services"
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/75 transition hover:text-accent"
                    >
                      All services
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-line bg-surface py-16 lg:py-24">
        <Container>
          <SectionHeading
            eyebrow="How we deliver"
            title="One operations standard from brief to wrap-up"
            description="A clear, accountable workflow for meetings, incentive travel, conferences and exhibitions — with a named event lead from proposal to final report."
          />

          <div className="overflow-hidden rounded-2xl border border-line bg-white">
            <StaggerGroup className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              {deliverySteps.map((step, index) => {
                const Icon = step.icon;
                return (
                  <StaggerItem key={step.title}>
                    <div className="group flex h-full flex-col justify-between p-6 transition-colors hover:bg-surface">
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
                  </StaggerItem>
                );
              })}
            </StaggerGroup>
          </div>

          <div className="mt-8 grid gap-4 rounded-2xl border border-line bg-white p-6 sm:grid-cols-3">
            {[
              {
                title: "Single point of contact",
                copy: "One event lead owns the brief, budget, vendors and run sheet from start to finish.",
              },
              {
                title: "Transparent budgeting",
                copy: "Itemised proposals with clear inclusions so you can approve with confidence.",
              },
              {
                title: "Pan-India & overseas",
                copy: "Trusted venue and travel partners across India and international destinations.",
              },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-3">
                <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent text-ink">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-ink">{item.title}</p>
                  <p className="mt-1 text-xs leading-6 text-ink-soft">{item.copy}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <CtaStrip
        eyebrow="Start a brief"
        title="Ready to plan your next business event?"
        description="Share your objective, guest count, preferred city and dates — our team will return with a venue plan, production scope and transparent estimate."
        primaryLabel="Contact our team"
        primaryTo="/contact"
        secondaryLabel="All services"
        secondaryTo="/services"
      />
    </>
  );
}
