import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
  type LucideIcon,
} from "lucide-react";

import { PageHero } from "@/components/layout/page-hero";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { api } from "@/lib/api";
import { contactChannels, faqs } from "@/lib/site-data";
import { toneIcon, type Tone } from "@/lib/tone";
import { editorialCricketImage } from "@/lib/tournament-images";
import { cn } from "@/lib/utils";
import { StaggerGroup, StaggerItem } from "@/motion";

const channelMeta: Record<string, { icon: LucideIcon; tone: Tone }> = {
  Email: { icon: Mail, tone: "flame" },
  Phone: { icon: Phone, tone: "emerald" },
  "Registered Office": { icon: MapPin, tone: "navy" },
  Hours: { icon: Clock, tone: "amber" },
};

const fieldClass =
  "h-11 w-full rounded-xl border border-line bg-white px-3.5 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-[#b7f24d] focus:ring-4 focus:ring-[#b7f24d]/25";

export function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [confirmationEmailSent, setConfirmationEmailSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setSubmitting(true);
    setError(null);
    setSubmitted(false);

    try {
      const result = await api.submitContact({
        name: String(data.get("name") ?? "").trim(),
        email: String(data.get("email") ?? "").trim(),
        phone: String(data.get("phone") ?? "").trim() || undefined,
        subject: String(data.get("subject") ?? "").trim() || undefined,
        message: String(data.get("message") ?? "").trim(),
      });
      form.reset();
      setConfirmationEmailSent(Boolean(result.emailSent));
      setSubmitted(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not send your message. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageHero
        eyebrow="Get in Touch"
        title="Contact Us"
        description="Questions about a tournament, corporate sports day, cricket tour, broadcast or partnership? Tell us what you need and our operations desk will respond."
        backgroundImage={editorialCricketImage(3)}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "Contact Us" }]}
      />

      <section className="bg-surface py-12">
        <Container>
          <StaggerGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {contactChannels.map((channel) => {
              const meta = channelMeta[channel.title] ?? { icon: Mail, tone: "amber" as Tone };
              const Icon = meta.icon;
              return (
                <StaggerItem key={channel.title}>
                  <div className="h-full rounded-2xl border border-line bg-white p-5 transition-colors hover:border-[#b7f24d]">
                    <span className={cn("grid h-10 w-10 place-items-center rounded-xl", toneIcon[meta.tone])}>
                      <Icon className="h-5 w-5" strokeWidth={1.9} />
                    </span>
                    <p className="mt-3.5 text-xs font-semibold text-ink-soft">
                      {channel.title}
                    </p>
                    {channel.title === "Email" ? (
                      <div className="mt-1 space-y-1">
                        <a
                          href={`mailto:${channel.value}`}
                          className="block break-all text-sm font-semibold leading-snug text-ink transition hover:text-flame-700"
                        >
                          {channel.value}
                        </a>
                        {channel.secondaryValue ? (
                          <a
                            href={`mailto:${channel.secondaryValue}`}
                            className="block break-all text-sm font-semibold leading-snug text-ink transition hover:text-flame-700"
                          >
                            {channel.secondaryValue}
                          </a>
                        ) : null}
                      </div>
                    ) : (
                      <p className="mt-1 text-sm font-semibold leading-snug text-ink">{channel.value}</p>
                    )}
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </Container>
      </section>

      <section className="border-t border-line bg-white py-14 lg:py-20">
        <Container className="grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div>
            <SectionHeading
              eyebrow="Send a message"
              title="Tell us what you are planning"
              description="Fill in the brief and we will reply within one business day. For match-day support, call us directly."
            />

            {submitted ? (
              <div className="mb-5 flex items-start gap-3 rounded-2xl border border-ink/20 bg-accent/25 p-4 text-sm text-ink">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-ink" />
                <div>
                  <p className="font-semibold">Message sent successfully.</p>
                  <p className="mt-0.5 text-ink-soft">
                    {confirmationEmailSent
                      ? "We've sent a confirmation email to your inbox and our team will get back to you within one business day."
                      : "Our team has received your message and will get back to you within one business day."}
                  </p>
                </div>
              </div>
            ) : null}
            {error ? (
              <div className="mb-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                {error}
              </div>
            ) : null}

            <form
              className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 pt-7 shadow-[0_18px_40px_-30px_rgba(10,10,10,0.3)] sm:p-8 sm:pt-9"
              onSubmit={handleSubmit}
            >
              <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-[#b7f24d]" />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="mb-1.5 block text-xs font-semibold text-ink">
                    Full name
                  </label>
                  <input id="name" name="name" required placeholder="Your name" className={fieldClass} />
                </div>
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-ink">
                    Email address
                  </label>
                  <input id="email" name="email" type="email" required placeholder="you@example.com" className={fieldClass} />
                </div>
                <div>
                  <label htmlFor="phone" className="mb-1.5 block text-xs font-semibold text-ink">
                    Phone number
                  </label>
                  <input id="phone" name="phone" type="tel" placeholder="+91 99303 44130" className={fieldClass} />
                </div>
                <div>
                  <label htmlFor="subject" className="mb-1.5 block text-xs font-semibold text-ink">
                    I am interested in
                  </label>
                  <select id="subject" name="subject" required defaultValue="" className={cn(fieldClass, "pr-9")}>
                    <option value="" disabled>
                      Select an option
                    </option>
                    <optgroup label="Sports events & tours">
                      <option>Corporate sports event</option>
                      <option>Community &amp; associations event</option>
                      <option>Domestic cricket tour</option>
                      <option>International cricket tour</option>
                    </optgroup>
                    <optgroup label="Business Events">
                      <option>Corporate Meetings &amp; Offsites</option>
                      <option>Incentive Travel &amp; Experiences</option>
                      <option>Conference &amp; Summit Management</option>
                      <option>Exhibition &amp; Expo Management</option>
                    </optgroup>
                    <optgroup label="Business verticals">
                      <option>ActiCAST — Broadcasting &amp; live streaming</option>
                      <option>ActiSCORE — Sports technology &amp; scoring</option>
                      <option>ActiEVENTS — Event management</option>
                      <option>ActiSPORTS — Sports management</option>
                    </optgroup>
                    <optgroup label="More">
                      <option>Donate your gear</option>
                      <option>Tournament registration</option>
                      <option>Bharat Army Cricket Club</option>
                      <option>Partnership</option>
                      <option>Careers</option>
                      <option>Something else</option>
                    </optgroup>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="message" className="mb-1.5 block text-xs font-semibold text-ink">
                    Message
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    required
                    rows={5}
                    placeholder="Tell us about your team, dates, city or requirement…"
                    className="w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-[#b7f24d] focus:ring-4 focus:ring-[#b7f24d]/25"
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-ink-soft">We never share your details with third parties.</p>
                <button
                  type="submit"
                  disabled={submitting}
                  className={buttonStyles({ size: "md", className: "justify-center focus-visible:ring-[#b7f24d]" })}
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {submitting ? "Sending…" : "Send message"}
                </button>
              </div>
            </form>
          </div>

          <div className="space-y-5">
            <div className="rounded-2xl bg-ink p-7 text-white">
              <p className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
                <MapPin className="h-3.5 w-3.5" />
                Registered Office
              </p>
              <p className="mt-4 font-display text-2xl font-bold leading-tight">
                ACTICOS Sports and Events
                <br />
                Kandivali West, Mumbai
              </p>
              <p className="mt-2 text-sm leading-relaxed text-white/60">
                Gokuldas Khimji Bunglow, 1st Floor, Opp Lata Hotel
                <br />
                Jethava Nagar, Kandivali West, Mumbai - 400067, Maharashtra, India
              </p>
              <div className="mt-6 flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-sm text-white/80">
                <MapPin className="h-4 w-4 text-accent" />
                Visits by appointment only
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-surface p-6">
              <h3 className="font-display text-xl font-bold text-ink">Quick answers</h3>
              <div className="mt-4 space-y-2.5">
                {faqs.map((faq) => (
                  <details key={faq.q} className="group rounded-xl border border-line bg-white px-4 py-3.5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-ink">
                      {faq.q}
                      <ChevronDown className="h-4 w-4 shrink-0 text-ink-soft transition group-open:rotate-180" />
                    </summary>
                    <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{faq.a}</p>
                  </details>
                ))}
              </div>
              <div className="mt-5 space-y-1.5">
                <a
                  href="mailto:acticossportsandevents@gmail.com"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink transition hover:underline"
                >
                  Still need help? Email us
                  <ArrowRight className="h-4 w-4" />
                </a>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-soft">
                  <a href="mailto:acticossportsandevents@gmail.com" className="font-medium text-ink transition hover:underline">
                    acticossportsandevents@gmail.com
                  </a>
                  <span aria-hidden>·</span>
                  <a href="mailto:acticossports@gmail.com" className="font-medium text-ink transition hover:underline">
                    acticossports@gmail.com
                  </a>
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
