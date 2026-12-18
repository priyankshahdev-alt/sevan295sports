import { useEffect, useState, type ComponentType, type SVGProps } from "react";
import { ArrowUpRight } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Link } from "react-router-dom";

import { Logo } from "@/components/brand/logo";
import { FacebookLogo, InstagramLogo, LinkedinLogo, YoutubeLogo } from "@/components/brand/social-icons";
import { Container } from "@/components/ui/container";
import { api, type FooterSettings } from "@/lib/api";

const defaultFooter: FooterSettings = {
  email: "acticossportsandevents@gmail.com",
  phone: "+91 99303 44130",
  addressLine1: "Gokuldas Khimji Bunglow, 1st Floor, Opp Lata Hotel,",
  addressLine2: "Jethava Nagar, Kandivali West, Mumbai - 400067, Maharashtra, India",
};

const footerColumns = [
  {
    title: "Explore",
    links: [
      { label: "Tournaments", to: "/tournaments" },
      { label: "News & Events", to: "/news" },
      { label: "Images", to: "/images" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Us", to: "/about" },
      { label: "Business Verticals", to: "/business-verticals" },
      { label: "Our Services", to: "/services" },
      { label: "Leadership", to: "/about/leadership" },
      { label: "Our Clients", to: "/about/clients" },
      { label: "Careers", to: "/about/careers" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Contact Us", to: "/contact" },
      { label: "Bharat Army Club", to: "/about/bharat-army" },
      { label: "User Login", to: "/login" },
      { label: "Admin Login", to: "/admin/login" },
    ],
  },
];

type BrandIcon = ComponentType<SVGProps<SVGSVGElement>>;

const socials: { label: string; href: string; icon: BrandIcon }[] = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/acticossportsandevents",
    icon: InstagramLogo,
  },
  {
    label: "Facebook",
    href: "https://www.facebook.com/share/1ESUDYi12Q/",
    icon: FacebookLogo,
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/@ActicosSportsAndEvents",
    icon: YoutubeLogo,
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/145526347/",
    icon: LinkedinLogo,
  },
];

const qrSocials: { label: string; href: string; icon: BrandIcon }[] = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/acticossportsandevents",
    icon: InstagramLogo,
  },
  {
    label: "YouTube",
    href: "https://www.youtube.com/@ActicosSportsAndEvents",
    icon: YoutubeLogo,
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/145526347/",
    icon: LinkedinLogo,
  },
];

export function Footer() {
  const [contact, setContact] = useState<FooterSettings>(defaultFooter);

  useEffect(() => {
    let active = true;
    const loadFooter = () => {
      api
        .footerSettings()
        .then((next) => {
          if (active) setContact(next);
        })
        .catch(() => undefined);
    };
    loadFooter();
    window.addEventListener("acticos:data-updated", loadFooter);
    return () => {
      active = false;
      window.removeEventListener("acticos:data-updated", loadFooter);
    };
  }, []);

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-ink text-white/75">
      <Container className="py-16 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.25fr_2fr]">
          <div className="max-w-sm">
            <Link to="/" aria-label="ACTICOS Sports and Events home" className="inline-flex">
              <Logo full variant="light" />
            </Link>
            <p className="mt-5 text-sm leading-relaxed text-white/70">
              Sports &amp; Events Organised to Perfection. From competitive club leagues to corporate tournaments — we
              bring organised sport closer to you across India.
            </p>

            <div className="mt-6 space-y-2 text-sm text-white/75">
              <a href={`mailto:${contact.email}`} className="block transition hover:text-accent">
                {contact.email}
              </a>
              <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className="block transition hover:text-accent">
                {contact.phone}
              </a>
              <p className="text-white/60 leading-relaxed">
                {contact.addressLine1}
                {contact.addressLine2 ? (
                  <>
                    <br />
                    {contact.addressLine2}
                  </>
                ) : null}
              </p>
            </div>

            <div className="mt-6 flex items-center gap-1">
              {socials.map((social) => {
                const Icon = social.icon;
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label={social.label}
                    title={social.label}
                    className="grid h-10 w-10 place-items-center transition duration-200 hover:-translate-y-0.5 hover:scale-105"
                  >
                    <Icon className="h-6 w-6" />
                  </a>
                );
              })}
            </div>
          </div>

          <div>
            <div className="grid gap-8 sm:grid-cols-3">
              {footerColumns.map((column) => (
                <nav key={column.title} aria-label={column.title}>
                  <h3 className="font-display text-sm font-semibold text-white">{column.title}</h3>
                  <ul className="mt-4 space-y-2.5">
                    {column.links.map((link) => (
                      <li key={link.label}>
                        <Link
                          to={link.to}
                          className="group inline-flex items-center gap-1.5 text-sm text-white/65 transition hover:text-accent"
                        >
                          {link.label}
                          <ArrowUpRight className="h-3 w-3 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-white/10 pt-6">
              {qrSocials.map((social) => {
                const Icon = social.icon;
                return (
                  <a
                    key={social.label}
                    href={social.href}
                    target="_blank"
                    rel="noreferrer noopener"
                    aria-label={`Scan or open ACTICOS on ${social.label}`}
                    title={`${social.label} QR code`}
                    className="group inline-flex rounded-xl border border-white/10 bg-white p-2 transition duration-200 hover:-translate-y-0.5 hover:border-accent/60"
                  >
                    <span className="relative block">
                      <QRCodeSVG
                        value={social.href}
                        size={104}
                        level="H"
                        marginSize={1}
                        bgColor="#ffffff"
                        fgColor="#0A0A0A"
                        title={`QR code to ACTICOS on ${social.label}`}
                      />
                      <span className="pointer-events-none absolute left-1/2 top-1/2 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-md bg-white p-1 shadow-[0_0_0_2px_#ffffff]">
                        <Icon className="h-full w-full" />
                      </span>
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </Container>

      <div className="border-t border-white/10">
        <Container className="flex flex-col items-center justify-between gap-2 py-5 text-xs text-white/50 sm:flex-row">
          <p>© {new Date().getFullYear()} ACTICOS Sports and Events. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link to="/privacy-policy" className="transition hover:text-white">
              Privacy Policy
            </Link>
            <span aria-hidden>·</span>
            <Link to="/terms-of-service" className="transition hover:text-white">
              Terms &amp; Conditions
            </Link>
          </div>
        </Container>
      </div>
    </footer>
  );
}
