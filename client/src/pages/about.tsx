import { useState } from "react";
import { cloudinaryAssetUrl } from "@/lib/cloudinary";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Globe2,
  Handshake,
  Lightbulb,
  Quote,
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
import { leadership } from "@/lib/site-data";
import { editorialCricketImage } from "@/lib/tournament-images";
import { Reveal } from "@/motion";

const checkpoints = [
  "World-class cricket tournaments and corporate sporting events",
  "Strategic planning, professional execution and operational excellence",
  "In-house broadcasting, digital marketing and sports technology",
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

const focusAreas = [
  "Cricket tournaments",
  "Corporate leagues",
  "Event services",
  "Broadcasting",
  "Digital marketing",
  "Sports technology",
];

function FounderPortrait() {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="relative aspect-[4/5] overflow-hidden rounded-3xl border border-line bg-ink">
      {!imageFailed ? (
        <img
          src={cloudinaryAssetUrl("/images/about/ankit-shah.jpg")}
          alt="Ankit Shah, Founder and Director of Acticos Sports and Events"
          className="h-full w-full object-cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <>
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(183,242,77,0.18),transparent_55%)]"
          />
          <div className="relative flex h-full flex-col items-center justify-center gap-4 p-8 text-center text-white">
            <span className="grid h-24 w-24 place-items-center rounded-full border border-white/15 bg-white/[0.05] font-display text-3xl font-extrabold text-accent">
              AS
            </span>
            <div>
              <p className="font-display text-xl font-bold">Ankit Shah</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">
                Founder &amp; Director
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function AboutPage() {
  const team = leadership.filter((person) => person.name !== "Ankit Shah").slice(0, 3);

  return (
    <>
      <PageHero
        eyebrow="About Us"
        title="Sports management & Premium event experiences"
        description="A sports management and event experiences company with a core expertise in organising world-class cricket tournaments and sporting events."
        backgroundImage={editorialCricketImage(1)}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "About Us", to: "/about" }, { label: "About Us" }]}
      />

      <section className="bg-surface py-14 lg:py-20">
        <Container className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-7">
            <SectionHeading
              eyebrow="About Us"
              title={
                <>
                  Cricket-first. <span className="text-flame-700">Professionally delivered.</span>
                </>
              }
              description="We specialise in creating exceptional sporting experiences through strategic planning, professional execution and innovative event management."
            />
            <div className="space-y-4 text-sm leading-relaxed text-ink-soft sm:text-base">
              <p>
                Acticos Sports &amp; Events is a sports management and event experiences company with a core expertise
                in organising world-class cricket tournaments and sporting events.
              </p>
              <p>
                From corporate cricket leagues to large-scale tournaments, we bring together passion, precision and
                excellence to deliver events that inspire players, engage audiences and create lasting impressions.
              </p>
            </div>
            <ul className="mt-6 space-y-3">
              {checkpoints.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm text-ink">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-ink" />
                  {point}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/services" className={buttonStyles({ size: "md" })}>
                Explore services
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/about/leadership" className={buttonStyles({ variant: "outline", size: "md" })}>
                Meet the team
              </Link>
            </div>
          </div>

          <Reveal className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-line bg-ink">
              <img
                src={cloudinaryAssetUrl("/images/editorial/premium-cricket-tournament.jpg")}
                alt="Batter playing a shot in a premium Acticos cricket tournament"
                loading="lazy"
                className="aspect-[4/5] w-full object-cover"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent"
              />
              <div className="absolute bottom-6 left-6 right-6 text-white">
                <p className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
                  <Trophy className="h-3.5 w-3.5" />
                  Player-first cricket
                </p>
                <p className="mt-2 font-display text-2xl font-bold leading-tight">
                  Professional stages for every level of the game.
                </p>
              </div>
            </div>
          </Reveal>
        </Container>
      </section>

      <section className="border-b border-white/10 bg-ink py-14 text-white lg:py-20">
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
                label: "Our Vision",
                text: "To establish Acticos as a globally recognised sports and events brand, setting new benchmarks in sporting excellence, event innovation and audience experiences.",
              },
              {
                icon: Target,
                label: "Our Mission",
                text: "To conceptualise, develop and deliver exceptional sporting experiences through innovation, professionalism and operational excellence, creating lasting value for players, partners, brands and sporting communities.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="rounded-2xl border border-white/12 bg-white/[0.04] p-6 sm:p-7">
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

      <section className="border-b border-line bg-surface py-14 lg:py-20">
        <Container className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
          <Reveal className="lg:col-span-5">
            <FounderPortrait />
            <figure className="relative mt-5 overflow-hidden rounded-2xl border border-line bg-white p-6">
              <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-accent" />
              <Quote className="h-5 w-5 text-flame-700" aria-hidden />
              <blockquote className="mt-3 font-display text-xl font-bold leading-snug tracking-[-0.02em] text-ink">
                “Every player deserves a professional experience. Bringing world-class standards and player-first
                thinking to every game you love.”
              </blockquote>
              <figcaption className="mt-4 flex items-center gap-2.5 text-xs font-semibold text-ink-soft">
                <span aria-hidden className="h-px w-5 bg-ink" />
                Ankit Shah · Founder &amp; Director, ACTICOS Sports &amp; Events
              </figcaption>
            </figure>
          </Reveal>

          <Reveal delay={0.08} className="lg:col-span-7">
            <SectionHeading
              eyebrow="The visionary behind Acticos"
              title="Ankit Shah"
              description="Founder & Director | Acticos Sports & Events"
              className="mb-5"
            />

            <div className="mt-2 space-y-4 text-sm leading-relaxed text-ink-soft sm:text-base">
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
                {focusAreas.map((item) => (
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

      <section className="border-t border-line bg-white py-14 lg:py-20">
        <Container>
          <SectionHeading
            eyebrow="Leadership"
            title="The people behind the platform"
            description="The people building Acticos Sports & Events and growing participation across Mumbai and India."
            action={
              <Link
                to="/about/leadership"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink transition hover:underline"
              >
                View full team
                <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {team.map((person) => (
              <div
                key={person.name}
                className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-ink/40"
              >
                {person.image ? (
                  <img
                    src={person.image}
                    alt={person.name}
                    loading="lazy"
                    className="h-14 w-14 shrink-0 rounded-xl border border-line object-cover"
                  />
                ) : (
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-ink font-display text-xl font-bold text-accent">
                    {person.initials}
                  </span>
                )}
                <div>
                  <p className="font-display text-lg font-bold text-ink">{person.name}</p>
                  <p className="text-xs font-semibold text-ink-soft">{person.role}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <CtaStrip
        eyebrow="Host with Acticos"
        title="Want to host a tournament with us?"
        description="Corporate leagues, maidan cups or destination tours — tell us what you have in mind and we will build the plan."
        primaryLabel="Start a conversation"
        primaryTo="/contact"
        secondaryLabel="Our Services"
        secondaryTo="/services"
      />
    </>
  );
}
