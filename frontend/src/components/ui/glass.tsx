"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { ArrowUpRight, Check, Clock, X } from "lucide-react";
import { cn, countdownParts, pad2 } from "@/lib/utils";
import { useNow } from "@/hooks/useNow";

/* ------------------------------------------------------------------ */
/* GlassCard                                                           */
/* ------------------------------------------------------------------ */

export function GlassCard({ className, children, interactive = false }: { className?: string; children: ReactNode; interactive?: boolean }) {
  return <section className={cn("glass rounded-2xl", interactive && "glass-hover", className)}>{children}</section>;
}

/* ------------------------------------------------------------------ */
/* AnimatedCounter                                                     */
/* ------------------------------------------------------------------ */

/** Counts up to `value` (and re-counts when it changes). Respects reduced motion via <MotionConfig>. */
export function AnimatedCounter({ value, pad = 0, duration = 1.1, className }: { value: number; pad?: number; duration?: number; className?: string }) {
  const motionValue = useMotionValue(0);
  const text = useTransform(motionValue, (v) => String(Math.round(v)).padStart(pad, "0"));

  useEffect(() => {
    const controls = animate(motionValue, value, { duration, ease: "easeOut" });
    return () => controls.stop();
  }, [value, duration, motionValue]);

  return <motion.span className={className}>{text}</motion.span>;
}

/* ------------------------------------------------------------------ */
/* DashboardStatCard                                                   */
/* ------------------------------------------------------------------ */

type StatTone = "emerald" | "cyan" | "amber";

const STAT_TONES: Record<StatTone, { card: string; icon: string; line: string; hex: string }> = {
  emerald: {
    card: "border-emerald-500/30 bg-gradient-to-br from-emerald-500/[0.16] to-white/[0.03] hover:border-emerald-400/50",
    icon: "text-emerald-400",
    line: "text-emerald-400",
    hex: "#10B981",
  },
  cyan: {
    card: "border-cyan-500/30 bg-gradient-to-br from-cyan-500/[0.14] to-white/[0.03] hover:border-cyan-400/50",
    icon: "text-cyan-400",
    line: "text-cyan-400",
    hex: "#06B6D4",
  },
  amber: {
    card: "border-amber-500/30 bg-gradient-to-br from-amber-500/[0.14] to-white/[0.03] hover:border-amber-400/50",
    icon: "text-amber-400",
    line: "text-amber-400",
    hex: "#F59E0B",
  },
};

/** Decorative trend line (purely visual, not data). */
function Sparkline({ tone }: { tone: StatTone }) {
  return (
    <svg viewBox="0 0 120 40" fill="none" aria-hidden className={cn("absolute bottom-0 right-0 h-10 w-28 opacity-60", STAT_TONES[tone].line)}>
      <defs>
        <linearGradient id={`spark-${tone}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={STAT_TONES[tone].hex} stopOpacity="0.28" />
          <stop offset="100%" stopColor={STAT_TONES[tone].hex} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 32 C 15 30, 22 18, 38 22 S 62 36, 78 20 S 104 8, 120 14 V40 H0 Z" fill={`url(#spark-${tone})`} />
      <path d="M0 32 C 15 30, 22 18, 38 22 S 62 36, 78 20 S 104 8, 120 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function DashboardStatCard({
  label,
  value,
  description,
  icon,
  tone = "emerald",
  href,
  pad = 2,
  isLoading,
}: {
  label: string;
  value: number | undefined;
  description: string;
  icon: ReactNode;
  tone?: StatTone;
  href?: string;
  pad?: number;
  isLoading?: boolean;
}) {
  const t = STAT_TONES[tone];
  const body = (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ type: "spring", stiffness: 320, damping: 22 }}
      className={cn("relative h-full overflow-hidden rounded-2xl border p-5 shadow-glass backdrop-blur-xl transition-colors", t.card)}
    >
      <Sparkline tone={tone} />
      <div className="relative flex items-start gap-4">
        <span className={cn("mt-1 shrink-0", t.icon)}>{icon}</span>
        <div className="min-w-0">
          {isLoading || value === undefined ? (
            <div className="skeleton h-9 w-16 rounded-md" role="status" aria-label="Loading" />
          ) : (
            <p className="text-4xl font-semibold leading-none tracking-tight text-white">
              <AnimatedCounter value={value} pad={pad} />
            </p>
          )}
          <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-zinc-200">{label}</p>
          <p className="mt-0.5 text-xs text-zinc-400">{description}</p>
        </div>
        {href && (
          <span className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-zinc-300" aria-hidden>
            <ArrowUpRight size={14} />
          </span>
        )}
      </div>
    </motion.div>
  );
  return href ? (
    <Link href={href} aria-label={`${label}: ${value ?? ""}`} className="block rounded-2xl">
      {body}
    </Link>
  ) : (
    body
  );
}

/* ------------------------------------------------------------------ */
/* Animated check + TrustBadge                                         */
/* ------------------------------------------------------------------ */

export function AnimatedCheck({ delay = 0, size = 20 }: { delay?: number; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0">
      <motion.circle
        cx="12"
        cy="12"
        r="10"
        fill="rgba(16,185,129,0.14)"
        stroke="#10B981"
        strokeWidth="1.5"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.6, delay, ease: "easeOut" }}
      />
      <motion.path
        d="M7.5 12.5l3 3 6-6.5"
        stroke="#34D399"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.4, delay: delay + 0.35, ease: "easeOut" }}
      />
    </svg>
  );
}

export function TrustBadge({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  return (
    <li className="flex items-center gap-3 text-sm text-zinc-200">
      <AnimatedCheck delay={delay} />
      {children}
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Timeline                                                            */
/* ------------------------------------------------------------------ */

export interface TimelineItem {
  id: string;
  title: ReactNode;
  subtitle?: ReactNode;
  meta?: ReactNode; // right-aligned (date)
  action?: ReactNode; // right-aligned (link / button)
  status: "success" | "pending" | "error";
}

const TIMELINE_DOT = {
  success: { cls: "border-emerald-500/60 bg-emerald-500/15 text-emerald-400", icon: <Check size={12} strokeWidth={3} /> },
  pending: { cls: "border-amber-500/60 bg-amber-500/15 text-amber-400", icon: <Clock size={12} strokeWidth={3} /> },
  error: { cls: "border-red-500/60 bg-red-500/15 text-red-400", icon: <X size={12} strokeWidth={3} /> },
} as const;

export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="relative">
      {items.map((item, index) => {
        const dot = TIMELINE_DOT[item.status];
        const isLast = index === items.length - 1;
        return (
          <motion.li
            key={item.id}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.35, delay: index * 0.06 }}
            className="relative flex gap-4 pb-5 last:pb-0"
          >
            {!isLast && <span className="absolute left-[11px] top-6 h-[calc(100%-1rem)] w-px bg-gradient-to-b from-white/20 to-white/5" aria-hidden />}
            <span className={cn("relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border", dot.cls)}>{dot.icon}</span>
            <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-zinc-100">{item.title}</p>
                {item.subtitle && <p className="mt-0.5 text-xs text-zinc-400">{item.subtitle}</p>}
              </div>
              <div className="flex items-center gap-4 text-xs text-zinc-400">
                {item.meta}
                {item.action}
              </div>
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* Countdown                                                           */
/* ------------------------------------------------------------------ */

/** Big d / h / m boxes (featured election). Ticks every second. */
export function CountdownBoxes({ target }: { target: string }) {
  const now = useNow(1000);
  const { days, hours, minutes } = countdownParts(target, now);
  const boxes = [
    { label: "Days", value: days },
    { label: "Hours", value: hours },
    { label: "Minutes", value: minutes },
  ];
  return (
    <div className="flex gap-2" role="timer" aria-label={`${days} days, ${hours} hours, ${minutes} minutes remaining`}>
      {boxes.map((b) => (
        <div key={b.label} className="w-[4.2rem] rounded-xl border border-white/10 bg-black/30 py-2.5 text-center">
          <p className="text-2xl font-semibold tabular-nums text-white">{pad2(b.value)}</p>
          <p className="text-[10px] uppercase tracking-wider text-zinc-400">{b.label}</p>
        </div>
      ))}
    </div>
  );
}

/** Compact "02d 14h 22m" text (election cards). Switches to seconds in the last minute. */
export function CountdownText({ target, className }: { target: string; className?: string }) {
  const now = useNow(1000);
  const { done, days, hours, minutes, seconds } = countdownParts(target, now);
  if (done) return <span className={className}>Now</span>;
  const text = days > 0 ? `${pad2(days)}d ${pad2(hours)}h ${pad2(minutes)}m` : hours > 0 ? `${pad2(hours)}h ${pad2(minutes)}m` : `${pad2(minutes)}m ${pad2(seconds)}s`;
  return <span className={cn("tabular-nums", className)}>{text}</span>;
}
