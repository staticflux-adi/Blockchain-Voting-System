"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/primitives";

/** Password field with a show/hide toggle. */
export function PasswordInput({ error, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { error?: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...rest} error={error} type={visible ? "text" : "password"} className="pr-10" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 hover:text-zinc-200"
      >
        {visible ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

/** 0-4 score. Only a hint for the person; the server enforces the real rules. */
export function passwordScore(password: string): number {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Za-z]/.test(password) && /\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password) && /[A-Z]/.test(password)) score += 1;
  return score;
}

const LABELS = ["Too short", "Weak", "Okay", "Good", "Strong"];
const COLORS = ["bg-red-400", "bg-red-400", "bg-amber-400", "bg-emerald-400", "bg-emerald-400"];

export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const score = passwordScore(password);
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1" aria-hidden>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1 flex-1 rounded-full ${i <= score ? COLORS[score] : "bg-white/10"}`} />
        ))}
      </div>
      <p className="mt-1 text-xs text-zinc-400">Password strength: {LABELS[score]}</p>
    </div>
  );
}
