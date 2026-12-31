import { useState } from "react";
import { cloudinaryAssetUrl } from "@/lib/cloudinary";
import {
  ArrowRight,
  Award,
  RadioTower,
  Building2,
  CheckCircle2,
  Globe2,
  Handshake,
  Lightbulb,
  MapPin,
  Target,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";

import { PageHero } from "@/components/layout/page-hero";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { CtaStrip } from "@/components/ui/cta-strip";
import { SectionHeading } from "@/components/ui/section-heading";
import { EDITORIAL_PHOTOS } from "@/lib/tournament-images";
import { Reveal, StaggerGroup, StaggerItem } from "@/motion";

type Capability = {
  title: string;
  description: string;
  icon: LucideIcon;
  image: string;
  alt: string;
  to: string;
};

const capabilities: Capability[] = [
  {
    title: "World-class cricket tournaments",
    description:
      "Professionally managed open, corporate and community cricket tournaments with structured formats, fixtures and match-day operations.",
    icon: Trophy,
    image: EDITORIAL_PHOTOS.awardsCeremony,
    alt: "Championship cricket trophy presented at a professional tournament",
    to: "/tournaments",
  },
  {
    title: "Corporate cricket leagues & sporting events",
    description:
      "Turnkey corporate sporting experiences that bring teams together through competition, hospitality and shared match days.",
    icon: Building2,
    image: EDITORIAL_PHOTOS.corporateCricket,
    alt: "Corporate cricket team huddled together before a match",
    to: "/services/corporate-sports-events",
  },
  {
    title: "End-to-end event services",
    description:
      "Strategic planning, venue coordination, officiating, hospitality, branding and on-ground execution under one accountable team.",
    icon: MapPin,
    image: EDITORIAL_PHOTOS.venueOperations,
    alt: "Prepared cricket pitch with stumps and match ball ready for play",
    to: "/services",
  },
  {
    title: "Broadcast, digital & sports technology",
    description:
      "In-house broadcasting, digital marketing and sports technology solutions that extend every event beyond the ground.",
    icon: RadioTower,
    image: EDITORIAL_PHOTOS.heroStadium,
    alt: "Floodlit cricket stadium prepared for a professionally produced match",
    to: "/business-verticals",
  },
];

const principles: { title: string; description: string; icon: LucideIcon }[] = [
  {
    title: "Professional standards",
    description: "Strategic planning, professional execution and uncompromising quality across every event.",
    icon: Award,
  },
  {
    title: "Player-first",
    description: "A truly player-first approach that puts participant experience at the centre of every decision.",
    icon: Users,
  },
  {
    title: "Innovation",
    description: "In-house broadcasting, digital marketing and sports technology that move the experience forward.",
    icon: Lightbulb,
  },
  {
    title: "Inclusive ecosystem",
    description: "A sporting ecosystem where everyone, regardless of age, gender or ability, can play and compete.",
    icon: Handshake,
  },
];

const heroCheckpoints = [
  "World-class cricket tournaments",
  "Corporate leagues & sporting events",
  "Broadcasting, digital & sports technology",
];

export function SportEventsPage() {
  const [photoFailed, setPhotoFailed] = useState(false);

  return (
    <>
      <PageHero
        eyebrow="About Us"
        title="Sports & Events"
        description="Acticos Sports & Events is a sports management and event experiences company with a core expertise in organising world-class cricket tournaments and sporting events."
        backgroundImage={EDITORIAL_PHOTOS.heroStadium}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "About Us", to: "/about" }, { label: "Sports & Events" }]}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/contact" className={buttonStyles({ variant: "accent", size: "md" })}>
            Plan an event
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link to="/services" className={buttonStyles({ variant: "outline-dark", size: "md" })}>
            Explore services
          </Link>
        </div>

        <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
          {heroCheckpoints.map((item) => (
            <span key={item} className="inline-flex items-center gap-2 text-xs font-medium text-white/70">
              <CheckCircle2 className="h-3.5 w-3.5 text-accent" />
              {item}
            </span>
          ))}
        </div>
      </PageHero>

      <section className="border-b border-line bg-surface py-16 lg:py-24">
        <Container className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <Reveal className="lg:col-span-6">
            <SectionHeading
              eyebrow="Who we are"
              title="Sporting experiences, professionally delivered"
              description="A sports management and event experiences company built around cricket, professional execution and a player-first approach."
              className="mb-6"
            />
            <div className="space-y-4 text-sm leading-relaxed text-ink-soft sm:text-base">
              <p>
                Acticos Sports &amp; Events is a sports management and event experiences company with a core
                expertise in organising world-class cricket tournaments and sporting events.
              </p>
              <p>
                We specialise in creating exceptional sporting experiences through strategic planning, professional
                execution and innovative event management. From corporate cricket leagues to large-scale tournaments,
                we bring together passion, precision and excellence to deliver events that inspire players, engage
                audiences and create lasting impressions.
              </p>
            </div>

            <div className="mt-7 grid gap-2.5 sm:grid-cols-2">
              {[
                "Strategic event planning",
                "Professional execution",
                "Innovative event management",
                "Player-first experiences",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-2.5 rounded-xl border border-line bg-white px-3.5 py-3 text-sm font-medium text-ink"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" />
                  {item}
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.08} className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-2xl border border-line bg-ink shadow-[0_24px_60px_-34px_rgba(10,10,10,0.3)]">
              <img
                src={EDITORIAL_PHOTOS.tournamentPlanning}
                alt="Cricket match in progress on a professionally prepared turf ground"
                className="aspect-[4/3] w-full object-cover"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-transparent"
              />
              <div className="absolute bottom-5 left-5 right-5 text-white">
                <p className="text-xs font-semibold text-accent">Cricket, delivered properly</p>
                <p className="mt-1.5 font-display text-xl font-bold leading-snug">
                  Professional stages for every level of the game.
                </p>
              </div>
            </div>
          </Reveal>
        </Container>
      </section>

      <section className="border-b border-white/10 bg-ink py-16 text-white lg:py-24">
        <Container>
          <SectionHeading
            dark
            eyebrow="What drives us"
            title="A clear vision. A player-first mission."
            description="We are building a sporting ecosystem where quality, professionalism and the player experience come first."
          />

          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            {[
              {
                icon: Globe2,
                label: "Our vision",
                text: "To establish Acticos as a globally recognised sports and events brand, setting new benchmarks in sporting excellence, event innovation and audience experiences.",
              },
              {
                icon: Target,
                label: "Our mission",
                text: "To conceptualise, develop and deliver exceptional sporting experiences through innovation, professionalism and operational excellence, creating lasting value for players, partners, brands and sporting communities.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-2xl border border-white/12 bg-white/[0.04] p-6 sm:p-7"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-ink">
                    <Icon className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <h3 className="mt-5 font-display text-2xl font-bold tracking-[-0.02em] text-white">{item.label}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-white/70 sm:text-base">{item.text}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {principles.map((principle) => {
              const Icon = principle.icon;
              return (
                <div key={principle.title} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <Icon className="h-5 w-5 text-accent" strokeWidth={1.8} />
                  <p className="mt-3 text-sm font-bold text-white">{principle.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/60">{principle.description}</p>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      <section className="border-b border-line bg-bg py-16 lg:py-24">
        <Container>
          <SectionHeading
            eyebrow="What we do"
            title="A complete sports and event capability"
            description="From the first planning conversation to the final presentation, every part of the event is handled by one accountable team."
          />

          <StaggerGroup className="mt-10 grid gap-6 md:grid-cols-2">
            {capabilities.map((capability, index) => {
              const Icon = capability.icon;
              return (
                <StaggerItem key={capability.title}>
                  <Link
                    to={capability.to}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-all duration-300 hover:-translate-y-1 hover:border-ink/35 hover:shadow-[0_22px_50px_-28px_rgba(10,10,10,0.25)]"
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-ink">
                      <img
                        src={capability.image}
                        alt={capability.alt}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                      />
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent"
                      />
                      <span className="absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-xl bg-ink/90 text-accent backdrop-blur-sm">
                        <Icon className="h-5 w-5" strokeWidth={1.8} />
                      </span>
                      <span className="absolute bottom-3 right-4 font-display text-xs font-bold tracking-[0.14em] text-white/90 tabular-nums">
                        0{index + 1}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-6 sm:p-7">
                      <h3 className="font-display text-2xl font-bold leading-tight tracking-[-0.02em] text-ink">
                        {capability.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{capability.description}</p>
                      <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-xs font-semibold text-ink">
                        Explore
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Link>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </Container>
      </section>

      <section className="border-b border-line bg-surface py-16 lg:py-24">
        <Container className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
          <Reveal className="lg:col-span-5">
            {/* Drop the final portrait at client/public/images/about/ankit-shah.jpg and it will appear automatically. */}
            <div className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-line bg-ink">
              {!photoFailed ? (
                <img
                  src={cloudinaryAssetUrl("/images/about/ankit-shah.jpg")}
                  alt="Ankit Shah, Founder and Director of Acticos Sports and Events"
                  className="h-full w-full object-cover"
                  onError={() => setPhotoFailed(true)}
                />
              ) : (
                <>
                  <div
                    aria-hidden
                    className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(196,255,0,0.18),transparent_55%)]"
                  />
                  <div className="relative flex h-full flex-col items-center justify-center gap-4 p-8 text-center text-white">
                    <span className="grid h-24 w-24 place-items-center rounded-full border border-white/15 bg-white/[0.05] font-display text-3xl font-extrabold text-accent">
                      AS
                    </span>
                    <div>
                      <p className="font-display text-xl font-bold">Ankit Shah</p>
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">
                        Photo coming soon
                      </p>
                    </div>
                    <p className="max-w-xs text-xs leading-relaxed text-white/55">
                      The portrait of Ankit Shah will be added here. The frame is ready for the final photograph.
                    </p>
                    <p className="text-[10px] font-medium text-white/35">
                      Suggested file: /images/about/ankit-shah.jpg
                    </p>
                  </div>
                </>
              )}
            </div>
          </Reveal>

          <Reveal delay={0.08} className="lg:col-span-7">
            <SectionHeading
              eyebrow="Leadership"
              title="The visionary behind Acticos"
              description="An entrepreneurial journey shaped by business leadership, a love for cricket and a commitment to raising the standard of the player experience."
              className="mb-5"
            />

            <div className="flex flex-wrap items-center gap-3">
              <h3 className="font-display text-2xl font-bold tracking-[-0.02em] text-ink">Ankit Shah</h3>
              <span className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-ink-soft">
                Founder &amp; Director | Acticos Sports &amp; Events
              </span>
            </div>

            <div className="mt-5 space-y-4 text-sm leading-relaxed text-ink-soft sm:text-base">
              <p>
                Driven by an entrepreneurial mindset and an enduring passion for cricket, Ankit Shah&apos;s journey
                reflects a unique blend of business leadership and sporting ambition.
              </p>
              <p>
                A Chemical Engineering graduate, Ankit began his career as a Project Engineer with a Swiss-based
                engineering company, gaining three years of professional experience before establishing Acticos
                International Pvt. Ltd., specialising in chemical raw materials and speciality ingredients
                distribution.
              </p>
              <p>
                His passion for cricket led him to found BAPL, bringing a new dimension to Mumbai&apos;s amateur
                cricketing community. However, differences in long-term vision, strategic priorities and expectations
                around quality and player experience meant that the brand was unable to fully align with his vision.
                This led him to take a step back and independently establish Acticos Sports &amp; Events, built on the
                principles of uncompromising quality, professional standards and a truly player-first approach.
              </p>
              <p>
                Today, Acticos aims to bridge the gap between recreational and professional cricket through
                professionally managed tournaments, end-to-end event services, in-house broadcasting, digital
                marketing and sports technology solutions.
              </p>
              <p>
                His vision is to create an inclusive sporting ecosystem where everyone, regardless of age, gender or
                ability, has the opportunity to play, compete and experience the sport they love.
              </p>
            </div>

            <div className="mt-7 rounded-2xl border border-line bg-white p-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-soft">Focus areas</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  "Cricket tournaments",
                  "Corporate leagues",
                  "Event services",
                  "Broadcasting",
                  "Digital marketing",
                  "Sports technology",
                ].map((item) => (
                  <span
                    key={item}
                    className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink"
                  >
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </Reveal>
        </Container>
      </section>

      <CtaStrip
        eyebrow="Host with us"
        title="Ready to host your next sporting event?"
        description="Share your format, squad size and preferred dates — our team will build the plan, the operations and the experience around it."
        primaryLabel="Plan your event"
        primaryTo="/contact"
        secondaryLabel="Explore services"
        secondaryTo="/services"
      />
    </>
  );
}
