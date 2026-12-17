import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  CalendarClock,
  CalendarDays,
  CalendarOff,
  CalendarRange,
  ClipboardCheck,
  ExternalLink,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Maximize,
  Menu,
  MessageSquare,
  Minimize,
  Newspaper,
  ScrollText,
  Settings,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { Logo } from "@/components/brand/logo";
import { useAuth } from "@/lib/auth";
import { useSeo } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { EASE_EDITORIAL } from "@/motion";

type AdminNavItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
  roles?: string[];
};

type AdminNavGroup = {
  label: string;
  items: AdminNavItem[];
};

const navGroups: AdminNavGroup[] = [
  {
    label: "Management",
    items: [
      { label: "Dashboard", to: "/admin", icon: LayoutDashboard, end: true },
      { label: "Tournaments", to: "/admin/tournaments", icon: Trophy, roles: ["super_admin", "tournament_admin"] },
      { label: "Players", to: "/admin/players", icon: UserRound, roles: ["super_admin", "tournament_admin"] },
      { label: "Teams", to: "/admin/teams", icon: Users, roles: ["super_admin", "tournament_admin"] },
      { label: "Auto Scheduling", to: "/admin/auto-scheduling", icon: CalendarClock, roles: ["super_admin", "tournament_admin"] },
      { label: "Calendar", to: "/admin/calendar", icon: CalendarRange, roles: ["super_admin", "tournament_admin"] },
      { label: "Matches & Schedule", to: "/admin/matches", icon: CalendarDays, roles: ["super_admin", "tournament_admin"] },
      { label: "Blackout Dates", to: "/admin/blackouts", icon: CalendarOff, roles: ["super_admin", "tournament_admin"] },
      { label: "Registrations", to: "/admin/registrations", icon: ClipboardCheck, roles: ["super_admin", "tournament_admin"] },
      { label: "Tournament Fees", to: "/admin/fees", icon: Wallet, roles: ["super_admin", "tournament_admin"] },
      { label: "Images", to: "/admin/images", icon: ImageIcon, roles: ["super_admin", "tournament_admin"] },
    ],
  },
  {
    label: "Content",
    items: [
      { label: "News & Events", to: "/admin/news", icon: Newspaper, roles: ["super_admin", "tournament_admin"] },
      { label: "Contact Inquiries", to: "/admin/inquiries", icon: MessageSquare, roles: ["super_admin", "tournament_admin"] },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Users & Roles", to: "/admin/users", icon: ShieldCheck, roles: ["super_admin"] },
      {
        label: "Site Settings",
        to: "/admin/settings",
        icon: Settings,
        roles: ["super_admin", "tournament_admin"],
      },
      { label: "Audit Logs", to: "/admin/audit", icon: ScrollText, roles: ["super_admin"] },
    ],
  },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useSeo({
    title: "Admin Panel",
    description: "ACTICOS Sports and Events administration.",
    path: location.pathname,
    noIndex: true,
  });

  useEffect(() => {
    setSidebarOpen(false);
    mainRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // Browsers may block fullscreen outside a user gesture.
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  const canSee = (item: AdminNavItem) =>
    !item.roles || Boolean(user && item.roles.some((role) => user.roles.includes(role)));

  const currentNav = navGroups
    .flatMap((group) => group.items)
    .find((item) =>
      item.end ? location.pathname === item.to : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`),
    );

  const CurrentIcon = currentNav?.icon ?? LayoutDashboard;

  return (
    <div className="flex h-dvh overflow-hidden bg-surface text-ink">
      {sidebarOpen ? (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-ink/70 backdrop-blur-sm lg:hidden"
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-dvh w-[264px] flex-col overflow-hidden border-r border-white/10 bg-ink text-white transition-transform duration-200 lg:z-40 lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="relative flex h-16 shrink-0 items-center justify-center border-b border-white/10 px-4">
          <Link to="/" aria-label="ACTICOS home" className="min-w-0">
            <Logo variant="light" className="h-10 sm:h-11" />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            className="absolute right-3 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-white/60 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="shrink-0 px-4 pb-0 pt-4">
          <div className="flex items-center justify-center gap-2">
            <span className="h-px w-5 bg-accent/70" />
            <span className="whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.14em] text-white/55">
              Operations control room
            </span>
            <span className="h-px w-5 bg-accent/70" />
          </div>
        </div>

        <nav
          aria-label="Admin"
          className="mt-2 flex-1 overflow-y-auto px-3 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {navGroups.map((group) => {
            const items = group.items.filter(canSee);
            if (items.length === 0) return null;
            return (
              <div key={group.label} className="mt-3 first:mt-1">
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/35">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          cn(
                            "group flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150",
                            isActive
                              ? "bg-accent font-semibold text-ink"
                              : "font-medium text-white/65 hover:bg-white/[0.06] hover:text-white",
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className={cn(
                                "h-[18px] w-[18px] shrink-0 transition-colors",
                                isActive ? "text-ink" : "text-white/45 group-hover:text-white",
                              )}
                            />
                            <span className="truncate">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="mt-3 space-y-0.5 border-t border-white/10 pt-3">
            <Link
              to="/"
              className="flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] font-medium text-white/65 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <ExternalLink className="h-[18px] w-[18px] shrink-0" />
              View public site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[13px] font-medium text-red-400 transition-colors hover:bg-red-500/10 hover:text-red-300"
            >
              <LogOut className="h-[18px] w-[18px] shrink-0" />
              Sign out
            </button>
          </div>
        </nav>
      </aside>

      <div className="flex h-dvh min-w-0 flex-1 flex-col lg:pl-[264px]">
        <header className="z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-line bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-white text-ink transition-colors hover:border-ink lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-ink text-accent">
                <CurrentIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="hidden truncate text-[11px] text-ink-soft sm:block">
                  Admin console
                </p>
                <p className="truncate font-display text-sm font-bold text-ink">{currentNav?.label ?? "Dashboard"}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <Link
              to="/"
              className="hidden items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-ink sm:inline-flex"
            >
              Public site
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              className="hidden h-9 w-9 place-items-center rounded-lg border border-line bg-white text-ink-soft transition-colors hover:border-ink hover:text-ink sm:grid"
            >
              {fullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="grid h-9 w-9 place-items-center rounded-lg border border-line bg-white text-ink-soft transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto bg-surface p-4 text-ink sm:p-6 lg:p-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
