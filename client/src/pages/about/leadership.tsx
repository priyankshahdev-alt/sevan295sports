import { useState } from "react";

import { PageHero } from "@/components/layout/page-hero";
import { Container } from "@/components/ui/container";
import { CtaStrip } from "@/components/ui/cta-strip";
import { SectionHeading } from "@/components/ui/section-heading";
import { leadership } from "@/lib/site-data";
import { editorialCricketImage } from "@/lib/tournament-images";
import { Reveal } from "@/motion";

type TeamPerson = {
  name: string;
  role: string;
  initials: string;
  image?: string | null;
  bio: string;
};

const LEADERSHIP_SECTIONS = [
  {
    title: "Leadership & Management",
    members: ["Ankit Shah", "Dr. Nidhi Shah"],
  },
  {
    title: "Sports Management & Operations",
    members: ["Jatin Nirmal", "Het Patel"],
  },
  {
    title: "Events & Corporate Experiences",
    members: ["Nikhil", "Ganesh Salkar"],
  },
  {
    title: "Marketing & Brand Communications",
    members: ["Meet Sagar", "Neha Kharwar", "Tanvi Bhatt"],
  },
  {
    title: "Finance, HR & Administration",
    members: ["Vaishali Sawant", "Bhoomika"],
  },
] as const;

function TeamAvatar({ person }: { person: TeamPerson }) {
  const [imageFailed, setImageFailed] = useState(false);
  const showPhoto = Boolean(person.image) && !imageFailed;

  return (
    <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-full border border-line bg-white ring-2 ring-white sm:h-32 sm:w-32">
      {showPhoto ? (
        <img
          src={person.image ?? ""}
          alt={`${person.name}, ${person.role}`}
          loading="lazy"
          onError={() => setImageFailed(true)}
          className="h-full w-full object-contain object-center p-0.5"
        />
      ) : (
        <span className="grid h-full w-full place-items-center font-display text-2xl font-bold text-accent">
          {person.initials}
        </span>
      )}
    </div>
  );
}

export function LeadershipPage() {
  const teamByName = new Map(leadership.map((person) => [person.name, person as TeamPerson]));
  const sections = LEADERSHIP_SECTIONS.map((section, index) => ({
    title: section.title,
    number: index + 1,
    members: section.members
      .map((name) => teamByName.get(name))
      .filter((person): person is TeamPerson => Boolean(person)),
  }));

  return (
    <>
      <PageHero
        eyebrow="About Us"
        title="The team behind the game"
        description="Behind every successful sporting experience is a team driven by passion, expertise and a shared vision. At Acticos, our diverse team brings together sports enthusiasts, event professionals and creative minds, working collectively to deliver excellence at every stage. United by our love for sports and commitment to quality, we turn ideas into experiences and challenges into achievements."
        backgroundImage={editorialCricketImage(5)}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "About Us", to: "/about" }, { label: "Leadership Team" }]}
      />

      <section className="bg-surface py-12 lg:py-16">
        <Container>
          <SectionHeading
            eyebrow="The team"
            title="Leadership & Management"
            description="A focused team of sports operators, event professionals, broadcasters, marketers and administrators building professional cricket experiences across India."
          />

          <div className="mt-8 space-y-6 lg:mt-9 lg:space-y-7">
            {sections.map((section, sectionIndex) => (
              <Reveal key={section.title} delay={sectionIndex * 0.04}>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-flame-700">
                    {String(section.number).padStart(2, "0")}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold tracking-[-0.03em] text-ink sm:text-2xl">
                    {section.title}
                  </h3>
                </div>

                {section.members.length === 0 ? (
                  <div className="mt-4 rounded-2xl border border-dashed border-line bg-white/60 p-5 text-sm text-ink-soft">
                    No team members in this section listed yet.
                  </div>
                ) : (
                  <div className="mt-2 grid gap-x-10 sm:grid-cols-2">
                    {section.members.map((person) => (
                      <div key={person.name} className="flex gap-5 border-b border-line py-4">
                        <TeamAvatar person={person} />
                        <div className="min-w-0">
                          <p className="font-display text-base font-bold leading-tight text-ink sm:text-lg">{person.name}</p>
                          <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-flame-700">
                            {person.role}
                          </p>
                          <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{person.bio}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      <CtaStrip
        eyebrow="Meet the team"
        title="Work with the team behind the game"
        description="Hosting a league, club cup or corporate tournament? Tell us what you are planning and our team will build the plan with you."
        primaryLabel="Contact us"
        primaryTo="/contact"
        secondaryLabel="About Acticos"
        secondaryTo="/about"
      />
    </>
  );
}
