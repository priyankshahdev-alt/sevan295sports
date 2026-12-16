import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { PageHero } from "@/components/layout/page-hero";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { CtaStrip } from "@/components/ui/cta-strip";
import { SectionHeading } from "@/components/ui/section-heading";
import { clients } from "@/lib/site-data";
import { editorialCricketImage } from "@/lib/tournament-images";

export function ClientsPage() {
  return (
    <>
      <PageHero
        eyebrow="About Us"
        title="Our Clients"
        description="Corporate teams, banks, consultancies and brands — we build sporting experiences that bring their people together."
        backgroundImage={editorialCricketImage(4)}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "About Us", to: "/about" }, { label: "Our Clients" }]}
      >
        <Link to="/contact" className={buttonStyles({ variant: "accent", size: "md" })}>
          Plan an event
          <ArrowRight className="h-4 w-4" />
        </Link>
      </PageHero>

      <section className="bg-white py-16 lg:py-24">
        <Container>
          <SectionHeading
            eyebrow="Trusted by"
            title={
              <>
                Brands that <span className="text-flame-700">play with us</span>
              </>
            }
            description="We have successfully conducted numerous sporting events and employee engagement activities for leading corporates and organisations, creating memorable experiences and fostering teamwork through sports and events."
          />

        </Container>

        <div className="mt-12 sm:mt-14">
          <div className="logo-marquee relative overflow-hidden">
            <div className="logo-marquee-track flex w-max">
              {[0, 1].map((setIndex) => (
                <div
                  key={setIndex}
                  aria-hidden={setIndex === 1 ? true : undefined}
                  className="flex shrink-0 items-center"
                >
                  {clients.map((client) => (
                    <div
                      key={`${setIndex}-${client.name}`}
                      className="flex h-24 w-[180px] shrink-0 items-center justify-center px-4 sm:h-28 sm:w-[240px] sm:px-6 lg:w-[270px]"
                    >
                      <img
                        src={client.logo}
                        alt={setIndex === 0 ? `${client.name} logo` : ""}
                        loading="lazy"
                        draggable={false}
                        style={{
                          maxWidth: `min(100%, ${Math.min(300, Math.round(client.maxWidth * 1.35))}px)`,
                          maxHeight: `${Math.min(112, Math.round(client.maxHeight * 1.5))}px`,
                        }}
                        className="h-auto w-auto select-none object-contain"
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-white py-16 lg:py-24">
        <Container className="grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <SectionHeading
              eyebrow="Why teams come back"
              title="Sport does what offsites cannot."
              description="A well-run tournament gives colleagues a shared goal, a reason to collaborate and a memory that outlasts the final whistle. We handle the fixtures, venues, officials and match-day production so your team can simply turn up and play."
            />
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/services/corporate-sports-events" className={buttonStyles({ size: "md" })}>
                Corporate sports events
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/about/leadership" className={buttonStyles({ variant: "outline", size: "md" })}>
                Meet the team
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-line bg-ink">
              <img
                src={editorialCricketImage(2)}
                alt="Corporate teams competing at an Acticos cricket tournament"
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>
        </Container>
      </section>

      <CtaStrip
        eyebrow="Play with us"
        title="Put your team on the field"
        description="Tell us your squad size, dates and city — we will build a corporate sports day your people will talk about for months."
        primaryLabel="Talk to our team"
        primaryTo="/contact"
        secondaryLabel="Explore services"
        secondaryTo="/services"
      />
    </>
  );
}
