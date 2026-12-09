"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Loader2, LogOut, Settings, ShieldCheck, User } from "lucide-react";
import { Badge, Button } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { displayName } from "@/lib/utils";

export function RoleBadge({ role }: { role: "ADMIN" | "VOTER" | undefined }) {
  if (!role) return null;
  return role === "ADMIN" ? (
    <Badge tone="cyan">
      <ShieldCheck size={11} className="mr-1" aria-hidden /> Administrator
    </Badge>
  ) : (
    <Badge tone="green">Voter</Badge>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-cyan-500 font-semibold text-zinc-950"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials || "V"}
    </span>
  );
}

/** Account button for the top bar: avatar + name, with a small menu. Reads the shared AuthContext. */
export function AccountMenu() {
  const { isReady, isAuthenticated, user, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!isReady) return <Loader2 size={18} className="animate-spin text-zinc-500" aria-label="Loading" />;

  if (!isAuthenticated) {
    return (
      <Link href="/login">
        <Button size="sm">Sign in</Button>
      </Link>
    );
  }

  const name = user?.name?.trim() || displayName(user);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.05] py-1 pl-1 pr-3 text-sm text-zinc-100 transition-colors hover:bg-white/[0.09]"
      >
        <Avatar name={name} size={30} />
        <span className="hidden max-w-[10rem] truncate font-medium sm:block">{name}</span>
        <ChevronDown size={14} className={`text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right rounded-xl border border-white/10 bg-zinc-900/95 p-2 shadow-2xl backdrop-blur-xl"
          >
            <div className="px-3 py-2.5">
              <p className="truncate text-sm font-semibold text-zinc-50">{name}</p>
              {user?.email && <p className="truncate text-xs text-zinc-400">{user.email}</p>}
              <div className="mt-2">
                <RoleBadge role={user?.role} />
              </div>
            </div>
            <div className="my-1 border-t border-white/10" />
            <Link role="menuitem" href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-200 hover:bg-white/[0.07]">
              <User size={16} aria-hidden /> Profile
            </Link>
            <Link role="menuitem" href="/settings" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-zinc-200 hover:bg-white/[0.07]">
              <Settings size={16} aria-hidden /> Account settings
            </Link>
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setOpen(false);
                logout();
                router.push("/login");
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-300 hover:bg-red-500/10"
            >
              <LogOut size={16} aria-hidden /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
