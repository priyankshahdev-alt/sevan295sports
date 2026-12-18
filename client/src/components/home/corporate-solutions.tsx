import {
  ArrowRight,
  Camera,
  ClipboardList,
  Flag,
  MapPin,
  Shirt,
  UtensilsCrossed,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Container } from "@/components/ui/container";
import { Reveal, StaggerGroup, StaggerItem } from "@/motion";

type Solution = {
  title: string;
  description: string;
  icon: LucideIcon;
};

const solutions: Solution[] = [
  {
    title: "Venue Booking",
    description: "Premium turfs, grounds and courts across Mumbai sourced and confirmed for your event.",
    icon: MapPin,
  },
  {
    title: "Apparel & Uniforms",
    description: "Custom branded kits and uniforms for teams to make every match feel official.",
    icon: Shirt,
  },
  {
    title: "Manpower",
    description: "Certified umpires, scorers, ground staff and coordinators — a full professional crew.",
    icon: Users,
  },
  {
    title: "Game Management",
    description: "Scheduling, draws, live scoring and real-time match management from toss to result.",
    icon: ClipboardList,
  },
  {
    title: "Food & Catering",
    description: "Refreshments, meals and hospitality arrangements tailored to your tournament.",
    icon: UtensilsCrossed,
  },
  {
    title: "Live Streaming",
    description: "Professional multi-camera live streaming through our in-house ActiCAST production team.",
    icon: Video,
  },
  {
    title: "Branding",
    description: "Banners, standees, boundary boards, backdrops and a complete event identity system.",
    icon: Flag,
  },
  {
    title: "Photography & Videography",
    description: "Event photography, highlight films and post-match media coverage for teams and sponsors.",
    icon: Camera,
  },
];

export function CorporateSolutions() {
  return (
    <section className="relative isolate overflow-hidden border-b border-line bg-surface py-16 lg:py-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(183,242,77,0.14),transparent_55%)]"
      />

      <Container className="relative">
        <Reveal className="mx-auto max-w-4xl text-center">
          <p className="inline-flex items-center gap-2 text-[13px] font-semibold tracking-[-0.01em] text-ink-soft">
            <span aria-hidden className="inline-block h-[2px] w-4 rounded-full bg-ink" />
            What We Deliver
            <span aria-hidden className="inline-block h-[2px] w-4 rounded-full bg-ink" />
          </p>
          <h2 className="mt-3 text-balance font-display text-[36px] font-extrabold uppercase leading-[0.95] tracking-[-0.035em] text-ink sm:text-[52px] lg:text-[64px]">
            Corporate Sports <span className="text-flame-700">Solutions</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-ink-soft sm:text-base">
            One operations standard from venue booking to broadcast — built for corporate organisations, clubs,
            societies and touring squads.
          </p>
        </Reveal>

        <StaggerGroup className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4 lg:gap-5">
          {solutions.map((solution) => {
            const Icon = solution.icon;
            return (
              <StaggerItem key={solution.title} className="h-full">
                <article className="group flex h-full flex-col rounded-2xl border border-line bg-white p-6 shadow-card transition-all duration-300 ease-out hover:-translate-y-1 hover:border-flame-400 hover:shadow-[0_22px_45px_-32px_rgba(101,163,13,0.45)]">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink text-accent transition-colors duration-300 group-hover:bg-accent group-hover:text-ink">
                    <Icon className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <h3 className="mt-6 font-display text-lg font-bold tracking-[-0.015em] text-ink">
                    {solution.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{solution.description}</p>
                </article>
              </StaggerItem>
            );
          })}
        </StaggerGroup>

        <Reveal
          delay={0.16}
          className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 border-t border-line pt-6 text-sm"
        >
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 font-semibold text-ink transition hover:text-flame-700"
          >
            Explore all services
            <ArrowRight className="h-4 w-4" />
          </Link>
          <span aria-hidden className="hidden h-4 w-px bg-line sm:block" />
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 font-semibold text-ink-soft transition hover:text-ink"
          >
            Plan your event
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
      </Container>
    </section>
  );
}
