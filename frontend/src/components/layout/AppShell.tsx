"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { History, LayoutDashboard, ListChecks, Lock, Menu, PlusCircle, Settings, ShieldCheck, User, Vote, X, type LucideIcon } from "lucide-react";
import { AccountMenu } from "@/components/layout/AccountMenu";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** match only the exact path (used for "overview" links that are a prefix of other links) */
  exact?: boolean;
}

const VOTER_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/elections", label: "Elections", icon: Vote },
  { href: "/history", label: "Voting history", icon: History },
  { href: "/profile", label: "Profile", icon: User, exact: true },
  { href: "/settings", label: "Settings", icon: Settings, exact: true },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/elections", label: "Elections", icon: ListChecks },
  { href: "/admin/elections/new", label: "Create election", icon: PlusCircle, exact: true },
];

function isActive(pathname: string, item: NavItem, siblings: NavItem[]): boolean {
  if (item.exact) return pathname === item.href;
  if (pathname !== item.href && !pathname.startsWith(`${item.href}/`)) return false;
  // Do not highlight a parent link when a more specific sibling link matches (e.g. /admin/elections/new)
  return !siblings.some((s) => s !== item && s.href.length > item.href.length && (pathname === s.href || pathname.startsWith(`${s.href}/`)));
}

function NavLinks({ items, pathname, onNavigate, indicatorId }: { items: NavItem[]; pathname: string; onNavigate?: () => void; indicatorId: string }) {
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const active = isActive(pathname, item, items);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                active ? "text-emerald-300" : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
              )}
            >
              {active && (
                <motion.span
                  layoutId={indicatorId}
                  className="absolute inset-0 rounded-xl border border-emerald-500/25 bg-emerald-500/10 shadow-[inset_0_0_20px_rgba(16,185,129,0.08)]"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <Icon size={18} aria-hidden className="relative" />
              <span className="relative">{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function ProtectedNote() {
  return (
    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3.5">
      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
        <Lock size={14} aria-hidden /> Your vote is protected
      </div>
      <p className="mt-1 text-xs leading-relaxed text-zinc-400">Encrypted end to end and recorded on a public blockchain. Your choice is never stored by this app.</p>
    </div>
  );
}

export function AppShell({ children, area }: { children: ReactNode; area: "admin" | "voter" }) {
  const pathname = usePathname() ?? "";
  const { isAdmin } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => setDrawerOpen(false), [pathname]);

  const items = area === "admin" ? ADMIN_NAV : VOTER_NAV;

  const brand = (
    <Link href={area === "admin" ? "/admin" : "/dashboard"} className="flex items-center gap-2.5 px-2 text-lg font-bold tracking-tight text-zinc-50">
      <span className="rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 p-1.5 text-zinc-950 shadow-glow">
        <ShieldCheck size={18} aria-hidden />
      </span>
      ChainVote
    </Link>
  );

  const sidebarBody = (indicatorId: string) => (
    <div className="flex h-full flex-col">
      <div className="mb-7">{brand}</div>
      {area === "admin" && <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Administration</p>}
      <NavLinks items={items} pathname={pathname} onNavigate={() => setDrawerOpen(false)} indicatorId={indicatorId} />

      {/* Switch between the two areas for admins */}
      {isAdmin && (
        <div className="mt-5 border-t border-white/[0.07] pt-4">
          <Link
            href={area === "admin" ? "/dashboard" : "/admin"}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-400 transition-colors hover:bg-white/[0.05] hover:text-zinc-100"
          >
            <ShieldCheck size={18} aria-hidden />
            {area === "admin" ? "Voter view" : "Admin console"}
          </Link>
        </div>
      )}

      <div className="mt-auto pt-6">
        <ProtectedNote />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-zinc-950">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/10 bg-black/30 p-4 backdrop-blur-xl lg:block" aria-label="Primary">
        {sidebarBody("nav-indicator-desktop")}
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-black/70"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              aria-hidden
            />
            <motion.aside
              className="absolute inset-y-0 left-0 w-72 border-r border-white/10 bg-zinc-950 p-4 shadow-2xl"
              aria-label="Primary"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
            >
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="absolute right-3 top-3 rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.07] hover:text-zinc-200"
              >
                <X size={18} />
              </button>
              {sidebarBody("nav-indicator-mobile")}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-white/10 bg-zinc-950/60 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="rounded-lg p-2 text-zinc-300 hover:bg-white/[0.07] lg:hidden"
          >
            <Menu size={20} />
          </button>
          <div className="hidden text-sm text-zinc-500 lg:block">{area === "admin" ? "Admin console" : "Voter portal"}</div>
          <AccountMenu />
        </header>

        <main id="main" className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
