import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import { Logo } from "@/components/brand/logo";
import { BusinessWordmark } from "@/components/brand/business-wordmark";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { api, type Tournament } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { initials, roleLabel } from "@/lib/format";
import { businessVerticals } from "@/lib/site-data";
import { tournamentSticker } from "@/lib/tournament-images";
import { cn } from "@/lib/utils";
import { EASE_EDITORIAL } from "@/motion";

type NavItem = { label: string; to: string; description?: string; logo?: string | null };

type NavChild = {
  label: string;
  to: string;
  description?: string;
  brand?: string;
  children?: NavItem[];
};

type NavGroup = {
  label: string;
  to: string;
  items: NavChild[];
};

function leagueCategoryLabel(category: string) {
  if (category === "corporate") return "Corporate Leagues";
  if (category === "open") return "Open Leagues";
  const label = category
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
  return label.endsWith("Leagues") ? label : `${label} Leagues`;
}

const baseNavGroups: NavGroup[] = [
  {
    label: "About",
    to: "/about",
    items: [
      { label: "About Us", to: "/about" },
      { label: "Leadership Team", to: "/about/leadership" },
      { label: "Our Clients", to: "/about/clients" },
      { label: "Bharat Army Cricket Club", to: "/about/bharat-army" },
      { label: "Careers", to: "/about/careers" },
    ],
  },
  {
    label: "Business Verticals",
    to: "/business-verticals",
    items: businessVerticals.map((vertical) => ({
      label: vertical.name,
      to: `/business-verticals/${vertical.slug}`,
      description: vertical.tagline,
      brand: vertical.suffix,
    })),
  },
  {
    label: "Services",
    to: "/services",
    items: [
      { label: "Corporate Sports Events", to: "/services/corporate-sports-events" },
      { label: "Community & Associations Sport Events", to: "/services/community-sports-events" },
      {
        label: "Cricket Tours",
        to: "/services/cricket-tours",
        children: [
          { label: "Domestic Tours", to: "/services/domestic-cricket-tour", description: "Cricket tours across India" },
          {
            label: "International Tours",
            to: "/services/international-cricket-tour",
            description: "Overseas cricket experiences",
          },
        ],
      },
      { label: "Donate Your Gear", to: "/services/donate-your-gear" },
      { label: "Business Events", to: "/services/business-events" },
    ],
  },
];

const tailLinks: NavItem[] = [
  { label: "Images", to: "/images" },
  { label: "News", to: "/news" },
  { label: "Contact", to: "/contact" },
];

function DesktopNavGroup({ group }: { group: NavGroup }) {
  const [open, setOpen] = useState(false);
  const [expandedChild, setExpandedChild] = useState<string | null>(null);
  const location = useLocation();
  const isActive = location.pathname === group.to || location.pathname.startsWith(`${group.to}/`);

  const close = () => {
    setOpen(false);
    setExpandedChild(null);
  };

  useEffect(() => {
    close();
    // Close when the route changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onScroll = () => close();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && !document.getElementById(`nav-group-${group.label}`)?.contains(target)) close();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, group.label]);

  return (
    <div
      id={`nav-group-${group.label}`}
      className="group relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={close}
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (!next || !event.currentTarget.contains(next)) close();
      }}
    >
      <NavLink
        to={group.to}
        aria-expanded={open}
        onClick={close}
        className={cn(
          "relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap px-2 py-2 text-[13px] font-semibold tracking-[-0.01em] transition-colors xl:px-3 xl:text-[14px]",
          isActive ? "text-ink" : "text-ink-soft hover:text-ink",
        )}
      >
        {isActive ? (
          <motion.span
            layoutId="navbar-active-underline"
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="absolute bottom-1 left-3 right-3 h-0.5 bg-ink"
          />
        ) : null}
        <span>{group.label}</span>
        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", open && "rotate-180")} />
      </NavLink>

      <div
        className={cn(
          "absolute left-0 top-full z-50 w-72 pt-2 transition-all duration-200 ease-out",
          open ? "visible translate-y-0 opacity-100" : "invisible translate-y-1 opacity-0",
        )}
      >
        <div className="divide-y divide-line rounded-xl border border-line bg-white p-1.5 shadow-[0_20px_50px_-24px_rgba(10,10,10,0.2)]">
          {group.items.map((item) => {
            const hasChildren = Boolean(item.children?.length);
            const isExpanded = expandedChild === item.label;

            if (!hasChildren) {
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={close}
                  className="flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-[13px] font-medium text-ink transition hover:bg-surface"
                >
                  <span className="min-w-0">
                    {item.brand ? (
                      <BusinessWordmark name={item.label} className="block text-[13px]" />
                    ) : (
                      <span className="block">{item.label}</span>
                    )}
                    {item.description ? (
                      <span className="mt-0.5 block text-[11px] font-medium leading-snug text-ink-soft">
                        {item.description}
                      </span>
                    ) : null}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-soft/60 opacity-0 transition group-hover:opacity-100" />
                </Link>
              );
            }

            return (
              <div
                key={item.label}
                className="relative"
                onMouseEnter={() => setExpandedChild(item.label)}
                onMouseLeave={() => setExpandedChild((current) => (current === item.label ? null : current))}
              >
                <Link
                  to={item.to}
                  aria-expanded={isExpanded}
                  onClick={close}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-[13px] font-medium transition",
                    isExpanded ? "bg-surface text-ink" : "text-ink hover:bg-surface",
                  )}
                >
                  <span className="min-w-0 flex-1 text-flame-800">{item.label}</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 -rotate-90 text-ink-soft" />
                </Link>

                {isExpanded ? (
                  <div className="absolute right-full top-0 z-50 pr-1.5 xl:left-full xl:right-auto xl:pl-1.5 xl:pr-0">
                    <div className="w-72 divide-y divide-line rounded-xl border border-line bg-white p-1.5 shadow-[0_20px_50px_-24px_rgba(10,10,10,0.22)] xl:w-80">
                      {item.children?.map((child) => (
                        <Link
                          key={child.label}
                          to={child.to}
                          onClick={close}
                          className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-[13px] text-ink transition hover:bg-surface"
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            {child.logo ? (
                              <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface">
                                <img
                                  src={child.logo}
                                  alt=""
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              </span>
                            ) : (
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-surface">
                                <span className="h-1.5 w-1.5 rounded-full bg-accent-dark" />
                              </span>
                            )}
                            <span className="min-w-0">
                              <span className="block break-words text-[13px] font-semibold leading-snug text-ink">
                                {child.label}
                              </span>
                              {child.description ? (
                                <span className="block truncate text-[11px] text-ink-soft">{child.description}</span>
                              ) : null}
                            </span>
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MobileNavGroup({
  index,
  group,
  open,
  onToggle,
}: {
  index: string;
  group: NavGroup;
  open: boolean;
  onToggle: () => void;
}) {
  const [expandedChild, setExpandedChild] = useState<string | null>(null);

  return (
    <div className="rounded-xl border border-line/70 bg-white transition-colors">
      <div className="flex items-center gap-2 px-4 py-3">
        <span className="font-display text-xs font-bold text-ink-soft tabular-nums">{index}</span>
        <NavLink
          to={group.to}
          className={({ isActive }) =>
            cn(
              "flex-1 font-display text-base font-bold tracking-[-0.02em] transition-colors",
              isActive ? "text-ink underline decoration-accent decoration-2 underline-offset-4" : "text-ink",
            )
          }
        >
          {group.label}
        </NavLink>
        <button
          type="button"
          aria-label={open ? `Hide ${group.label} links` : `Show ${group.label} links`}
          aria-expanded={open}
          onClick={onToggle}
          className={cn(
            "grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-surface text-ink transition",
            open && "bg-ink text-accent border-ink",
          )}
        >
          <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")} />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
            className="overflow-hidden border-t border-line/70 bg-surface/60"
          >
            <div className="space-y-1 p-3">
              {group.items.map((item) => {
                const hasChildren = Boolean(item.children?.length);
                const isExpanded = expandedChild === item.label;

                if (!hasChildren) {
                  return (
                    <NavLink
                      key={item.label}
                      to={item.to}
                      className={({ isActive }) =>
                        cn(
                          "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                          isActive
                            ? "bg-white font-semibold text-ink"
                            : "text-ink-soft hover:bg-white hover:text-ink",
                        )
                      }
                    >
                      <span className="min-w-0">
                        {item.brand ? (
                          <BusinessWordmark name={item.label} className="block text-sm" />
                        ) : (
                          <span className="block">{item.label}</span>
                        )}
                        {item.description ? (
                          <span className="mt-0.5 block text-[11px] font-medium leading-snug text-ink-soft">
                            {item.description}
                          </span>
                        ) : null}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-50" />
                    </NavLink>
                  );
                }

                return (
                  <div key={item.label} className="rounded-lg bg-white/70">
                    <div className="flex items-center gap-1 pr-1.5">
                      <NavLink
                        to={item.to}
                        className={({ isActive }) =>
                          cn(
                            "flex-1 px-3 py-2 text-sm transition-colors",
                            isActive ? "font-semibold text-ink" : "text-ink-soft hover:text-ink",
                          )
                        }
                      >
                        {item.label}
                      </NavLink>
                      <button
                        type="button"
                        aria-label={isExpanded ? `Hide ${item.label}` : `Show ${item.label}`}
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedChild((current) => (current === item.label ? null : item.label))}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-ink-soft transition hover:bg-surface hover:text-ink"
                      >
                        <ChevronDown className={cn("h-4 w-4 transition-transform duration-200", isExpanded && "rotate-180")} />
                      </button>
                    </div>

                    <AnimatePresence initial={false}>
                      {isExpanded ? (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
                          className="overflow-hidden border-t border-line/60 px-3 py-2"
                        >
                          <div className="space-y-1">
                            {item.children?.map((child) => (
                              <NavLink
                                key={child.label}
                                to={child.to}
                                className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-soft transition hover:bg-surface hover:text-ink"
                              >
                                {child.logo ? (
                                  <img
                                    src={child.logo}
                                    alt=""
                                    loading="lazy"
                                    className="h-7 w-7 shrink-0 rounded-md object-cover"
                                  />
                                ) : (
                                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded bg-surface">
                                    <span className="h-1 w-1 rounded-full bg-accent-dark" />
                                  </span>
                                )}
                                <span className="truncate">{child.label}</span>
                              </NavLink>
                            ))}
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;
  const role = user.roles[0] ?? "fan";

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="group relative">
      <button
        type="button"
        aria-haspopup="true"
        className="flex h-10 items-center gap-2 rounded-full border border-line bg-surface pl-1.5 pr-3 text-sm font-semibold text-ink transition hover:border-ink/40"
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt={user.name} className="h-7 w-7 rounded-full object-cover" />
        ) : (
          <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-[11px] font-bold text-accent">
            {initials(user.name)}
          </span>
        )}
        <span className="hidden max-w-[96px] truncate 2xl:block">{user.name.split(" ")[0]}</span>
        <ChevronDown className="h-3.5 w-3.5 text-ink-soft transition group-hover:rotate-180" />
      </button>

      <div className="invisible absolute right-0 top-full z-50 w-64 translate-y-1 pt-2 opacity-0 transition-all duration-200 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100">
        <div className="divide-y divide-line rounded-xl border border-line bg-white shadow-[0_20px_50px_-24px_rgba(10,10,10,0.22)]">
          <div className="px-4 py-3">
            <p className="truncate text-sm font-bold text-ink">{user.name}</p>
            <p className="truncate text-xs text-ink-soft">{user.email}</p>
            <p className="mt-1 text-[11px] font-semibold text-ink-soft">{roleLabel(role)}</p>
          </div>
          <div className="py-1">
            <Link
              to="/dashboard"
              className="block px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-surface"
            >
              My dashboard
            </Link>
            {user.roles.some((item) => ["super_admin", "tournament_admin"].includes(item)) ? (
              <Link
                to="/admin"
                className="block px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-surface"
              >
                Admin dashboard
              </Link>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="block w-full px-4 py-2.5 text-left text-sm font-medium text-red-600 transition hover:bg-red-50"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

export function Navbar() {
  const { user, status, isStaff, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const lastScrollY = useRef(0);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const location = useLocation();

  useEffect(() => {
    lastScrollY.current = window.scrollY;
    const onScroll = () => {
      const currentY = window.scrollY;
      setScrolled(currentY > 12);

      if (currentY <= 48 || mobileOpen) {
        setHeaderHidden(false);
      } else if (currentY > lastScrollY.current + 6) {
        // Scrolling down -> move the header up and out of view
        setHeaderHidden(true);
      } else if (currentY < lastScrollY.current - 6) {
        // Scrolling up -> bring the header back
        setHeaderHidden(false);
      }

      lastScrollY.current = currentY;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  useEffect(() => {
    let active = true;
    const loadNavData = () => {
      api
        .tournaments()
        .then((rows) => {
          if (active) setTournaments(rows);
        })
        .catch(() => undefined);
    };
    loadNavData();
    window.addEventListener("acticos:data-updated", loadNavData);
    window.addEventListener("focus", loadNavData);
    return () => {
      active = false;
      window.removeEventListener("acticos:data-updated", loadNavData);
      window.removeEventListener("focus", loadNavData);
    };
  }, [location.pathname]);

  const navGroups = useMemo<NavGroup[]>(() => {
    // Keep the two permanent category options. Only real tournaments are listed
    // inside them, so deleted/fake tournaments never reappear here.
    const categories = Array.from(
      new Set([
        "open",
        "corporate",
        ...tournaments.map((tournament) => tournament.category ?? tournament.leagueCategory ?? "open"),
      ]),
    ).sort((a, b) => {
      if (a === "open") return -1;
      if (b === "open") return 1;
      return a.localeCompare(b);
    });

    const leagueItems: NavChild[] = categories.map((category) => ({
      label: leagueCategoryLabel(category),
      to: `/bapl/tournaments?category=${encodeURIComponent(category)}`,
      children: tournaments
        .filter((tournament) => (tournament.category ?? tournament.leagueCategory ?? "open") === category)
        .map((tournament) => ({
          label: tournament.name,
          to: `/tournaments/${tournament.slug}`,
          description: tournament.venueCity ?? tournament.format,
          logo: tournament.imageUrl || tournamentSticker(tournament.slug, tournament.name),
        })),
    }));

    return [
      ...baseNavGroups,
      {
        label: "Tournaments",
        to: "/tournaments",
        items: leagueItems,
      },
    ];
  }, [tournaments]);

  useEffect(() => {
    setMobileOpen(false);
    setOpenGroup(null);
    setHeaderHidden(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate("/");
  };

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-50 border-b backdrop-blur-md transition-[transform,background-color,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          scrolled ? "border-line bg-white/95 shadow-[0_8px_30px_-22px_rgba(10,10,10,0.2)]" : "border-line/80 bg-white/90",
          headerHidden && !mobileOpen ? "-translate-y-full" : "translate-y-0",
        )}
      >
        <Container className="flex h-[74px] items-center justify-between gap-4 lg:gap-3 xl:gap-6">
          <Link to="/" aria-label="ACTICOS Sports and Events home" className="shrink-0">
            <Logo variant="dark" className="h-10 sm:h-11 lg:h-9 xl:h-10" />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-0.5 lg:flex">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  "relative shrink-0 whitespace-nowrap px-2 py-2 text-[13px] font-semibold tracking-[-0.01em] transition-colors xl:px-3 xl:text-[14px]",
                  isActive ? "text-ink" : "text-ink-soft hover:text-ink",
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <motion.span
                      layoutId="navbar-active-underline"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute bottom-1 left-3 right-3 h-0.5 bg-ink"
                    />
                  ) : null}
                  Home
                </>
              )}
            </NavLink>

            {navGroups.map((group) => (
              <DesktopNavGroup key={group.label} group={group} />
            ))}

            {tailLinks.map((link) => (
              <NavLink
                key={link.label}
                to={link.to}
                className={({ isActive }) =>
                  cn(
                    "relative shrink-0 whitespace-nowrap px-2 py-2 text-[13px] font-semibold tracking-[-0.01em] transition-colors xl:px-3 xl:text-[14px]",
                    isActive ? "text-ink" : "text-ink-soft hover:text-ink",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <motion.span
                        layoutId="navbar-active-underline"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute bottom-1 left-3 right-3 h-0.5 bg-ink"
                      />
                    ) : null}
                    {link.label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            {status === "loading" ? (
              <div className="h-10 w-28 rounded-full bg-surface-strong" />
            ) : user ? (
              <UserMenu />
            ) : (
              <>
                <Link
                  to="/login"
                  className={buttonStyles({ variant: "outline", size: "sm", className: "h-10 whitespace-nowrap px-3 xl:px-4" })}
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className={buttonStyles({ variant: "primary", size: "sm", className: "h-10 whitespace-nowrap px-3 xl:px-4" })}
                >
                  Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-sm font-semibold text-ink transition hover:border-ink/40 hover:bg-white lg:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            <span>{mobileOpen ? "Close" : "Menu"}</span>
          </button>
        </Container>
      </header>

      <AnimatePresence>
        {mobileOpen ? (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-ink/55 backdrop-blur-sm"
            />

            <motion.aside
              aria-label="Mobile navigation drawer"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.32, ease: EASE_EDITORIAL }}
              className="relative ml-auto flex h-full w-full max-w-md flex-col border-l border-line bg-surface shadow-2xl"
            >
              <div className="flex h-[74px] shrink-0 items-center justify-between border-b border-line bg-white px-5">
                <Link to="/" onClick={() => setMobileOpen(false)} aria-label="ACTICOS Sports and Events home">
                  <Logo variant="dark" className="h-9" />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink transition hover:border-ink/40 hover:bg-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-6">
                <p className="mb-3 px-1 text-xs font-semibold text-ink-soft">Navigation</p>
                <nav aria-label="Mobile" className="space-y-2.5">
                  <NavLink
                    to="/"
                    end
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-2 rounded-xl border border-line/70 bg-white px-4 py-3 font-display text-base font-bold tracking-[-0.02em] transition-colors",
                        isActive ? "border-ink text-ink" : "text-ink hover:border-ink/40",
                      )
                    }
                  >
                    <span className="font-display text-xs font-bold text-ink-soft tabular-nums">01</span>
                    <span className="flex-1">Home</span>
                    <ArrowUpRight className="h-4 w-4 text-ink-soft" />
                  </NavLink>

                  {navGroups.map((group, idx) => (
                    <MobileNavGroup
                      key={group.label}
                      index={`0${idx + 2}`}
                      group={group}
                      open={openGroup === group.label}
                      onToggle={() => setOpenGroup((current) => (current === group.label ? null : group.label))}
                    />
                  ))}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {tailLinks.map((link) => (
                      <NavLink
                        key={link.label}
                        to={link.to}
                        className={({ isActive }) =>
                          cn(
                            "flex items-center justify-center rounded-xl border border-line/70 bg-white px-3 py-3 text-center font-display text-sm font-bold transition-colors",
                            isActive ? "border-ink bg-ink text-accent" : "text-ink hover:border-ink/40",
                          )
                        }
                      >
                        {link.label}
                      </NavLink>
                    ))}
                  </div>
                </nav>
              </div>

              <div className="shrink-0 border-t border-line bg-white px-5 py-4">
                {status === "loading" ? (
                  <div className="h-11 w-full rounded-xl bg-surface-strong" />
                ) : user ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">{user.name}</p>
                        <p className="truncate text-xs text-ink-soft">{user.email}</p>
                      </div>
                      <Link to="/dashboard" className={buttonStyles({ size: "sm" })}>
                        Dashboard
                      </Link>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-line pt-2.5 text-xs">
                      {isStaff ? (
                        <Link to="/admin" className="font-semibold text-ink hover:underline">
                          Admin Dashboard
                        </Link>
                      ) : (
                        <span className="text-ink-soft">Mumbai · Pan-India</span>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="font-semibold text-red-600 hover:underline"
                      >
                        Sign out
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <Link to="/login" className={buttonStyles({ variant: "outline", size: "md", className: "w-full justify-center" })}>
                        Login
                      </Link>
                      <Link to="/register" className={buttonStyles({ variant: "primary", size: "md", className: "w-full justify-center" })}>
                        Register
                      </Link>
                    </div>
                    <div className="flex items-center justify-between text-xs text-ink-soft">
                      <span>Mumbai · +91 99303 44130</span>
                      <Link to="/admin/login" className="font-semibold text-ink hover:underline">
                        Staff login
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
