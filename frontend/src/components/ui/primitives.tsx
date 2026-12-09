"use client";

import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Phase, TxStatus } from "@/types";

/* ---------------- Button ---------------- */

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";
type ButtonSize = "sm" | "md";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-emerald-500 text-zinc-950 shadow-glow hover:bg-emerald-400 disabled:bg-emerald-500/30 disabled:text-emerald-200/50 disabled:shadow-none",
  secondary: "border border-white/15 bg-white/[0.05] text-zinc-100 hover:bg-white/[0.10] disabled:text-zinc-600",
  danger: "bg-red-500 text-white hover:bg-red-400 disabled:bg-red-500/30 disabled:text-red-200/50",
  ghost: "text-zinc-300 hover:bg-white/[0.07] disabled:text-zinc-600",
};
const buttonSizes: Record<ButtonSize, string> = { sm: "px-3 py-1.5 text-xs", md: "px-4 py-2.5 text-sm" };

interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  icon?: ReactNode;
  children?: ReactNode;
}

export function Button({ variant = "primary", size = "md", isLoading, icon, className, children, disabled, type = "button", ...rest }: ButtonProps) {
  const inactive = Boolean(disabled || isLoading);
  return (
    <motion.button
      type={type}
      disabled={inactive}
      whileHover={inactive ? undefined : { y: -1 }}
      whileTap={inactive ? undefined : { scale: 0.97 }}
      transition={{ type: "spring", stiffness: 400, damping: 24 }}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed",
        buttonVariants[variant],
        buttonSizes[size],
        className
      )}
      {...rest}
    >
      {isLoading ? <Loader2 size={size === "sm" ? 14 : 16} className="animate-spin" aria-hidden /> : icon}
      {children}
    </motion.button>
  );
}

/* ---------------- Card ---------------- */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("glass rounded-2xl", className)}>{children}</section>;
}

export function CardHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
      <div>
        <h2 className="text-base font-semibold text-zinc-50">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-zinc-400">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/* ---------------- Badge ---------------- */

type BadgeTone = "slate" | "green" | "cyan" | "amber" | "red";
const badgeTones: Record<BadgeTone, string> = {
  slate: "bg-white/[0.07] text-zinc-300 ring-white/10",
  green: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  cyan: "bg-cyan-500/15 text-cyan-300 ring-cyan-500/30",
  amber: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
  red: "bg-red-500/15 text-red-300 ring-red-500/30",
};

export function Badge({ tone = "slate", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", badgeTones[tone], className)}>{children}</span>;
}

const phaseTone: Record<Phase, BadgeTone> = { draft: "slate", upcoming: "cyan", active: "green", completed: "amber", cancelled: "red" };
const phaseLabel: Record<Phase, string> = { draft: "Draft", upcoming: "Upcoming", active: "Live", completed: "Completed", cancelled: "Cancelled" };

export function PhaseBadge({ phase }: { phase: Phase }) {
  return (
    <Badge tone={phaseTone[phase]}>
      {phase === "active" && (
        <span className="relative mr-1.5 flex h-1.5 w-1.5" aria-hidden>
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
        </span>
      )}
      {phaseLabel[phase]}
    </Badge>
  );
}

const txTone: Record<TxStatus, BadgeTone> = { PENDING: "amber", CONFIRMED: "green", FAILED: "red" };
export function TxStatusBadge({ status }: { status: TxStatus }) {
  return <Badge tone={txTone[status]}>{status.charAt(0) + status.slice(1).toLowerCase()}</Badge>;
}

/* ---------------- StatCard (admin / results) ---------------- */

export function StatCard({
  label,
  value,
  icon,
  hint,
  isLoading,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
  hint?: string;
  isLoading?: boolean;
}) {
  return (
    <Card className="p-5 transition-colors hover:border-white/20">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-zinc-400">{label}</p>
        {icon && <span className="rounded-lg bg-emerald-500/10 p-2 text-emerald-400">{icon}</span>}
      </div>
      {isLoading ? (
        <div className="skeleton mt-3 h-8 w-20 rounded-md" role="status" aria-label="Loading" />
      ) : (
        <p className="mt-2 text-3xl font-semibold tracking-tight text-white">{value}</p>
      )}
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </Card>
  );
}

/* ---------------- Form fields ---------------- */

const fieldBase =
  "block w-full rounded-lg border bg-white/[0.04] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors focus:border-emerald-400/60 disabled:bg-white/[0.02] disabled:text-zinc-500";

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-zinc-200">
        {label} {required && <span className="text-red-400" aria-hidden>*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="mt-1 text-xs text-red-400">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>
      )}
    </div>
  );
}

export function Input({ error, className, id, ...rest }: InputHTMLAttributes<HTMLInputElement> & { error?: string }) {
  return (
    <input
      id={id}
      aria-invalid={Boolean(error)}
      aria-describedby={error && id ? `${id}-error` : undefined}
      className={cn(fieldBase, error ? "border-red-500/60" : "border-white/15", className)}
      {...rest}
    />
  );
}

export function Textarea({ error, className, id, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: string }) {
  return (
    <textarea
      id={id}
      aria-invalid={Boolean(error)}
      aria-describedby={error && id ? `${id}-error` : undefined}
      className={cn(fieldBase, "min-h-[96px] resize-y", error ? "border-red-500/60" : "border-white/15", className)}
      {...rest}
    />
  );
}

/* ---------------- Progress bar ---------------- */

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} aria-label={label} className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <motion.div
        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
        initial={{ width: 0 }}
        animate={{ width: `${clamped}%` }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      />
    </div>
  );
}
