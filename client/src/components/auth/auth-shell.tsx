import { CheckCircle2, ShieldCheck } from "lucide-react";
import { cloudinaryAssetUrl } from "@/lib/cloudinary";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { Logo } from "@/components/brand/logo";
import { Container } from "@/components/ui/container";

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="bg-surface py-12 lg:py-20">
      <Container className="max-w-5xl">
        <div className="grid overflow-hidden rounded-2xl border border-line bg-white lg:grid-cols-2">
          <div className="relative hidden flex-col overflow-hidden bg-ink p-10 text-white lg:flex">
            <img
              src={cloudinaryAssetUrl("/images/auth/auth-bg.jpg")}
              alt=""
              aria-hidden
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/90 via-ink/45 to-ink/95"
            />
            <div className="relative z-10 flex flex-1 flex-col">
              <Link to="/" aria-label="ACTICOS Sports and Events home">
                <Logo full variant="light" />
              </Link>

              <div className="mt-auto">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-accent">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified player access
                </span>
                <p className="mt-5 font-display text-4xl font-bold leading-[1.04] tracking-[-0.03em]">
                  Your tournament,
                  <br />
                  one login away.
                </p>
                <ul className="mt-6 space-y-3">
                  {[
                    "Follow maidan & turf tournaments",
                    "Manage squads, fixtures and tournament entries",
                    "Access your official ACTICOS digital ID card",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-white/75">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-10 text-xs text-white/40">© {new Date().getFullYear()} ACTICOS Sports and Events</p>
            </div>
          </div>

          <div className="p-6 sm:p-10">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-ink-soft">{eyebrow}</p>
            <h1 className="mt-2 font-display text-3xl font-extrabold leading-tight tracking-[-0.03em] text-ink sm:text-4xl">
              {title}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-soft">{subtitle}</p>

            <div className="mt-7">{children}</div>

            {footer ? <div className="mt-6 border-t border-line pt-5 text-sm text-ink-soft">{footer}</div> : null}
          </div>
        </div>
      </Container>
    </section>
  );
}
