"use client";

import { Fingerprint, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

/**
 * One-time identity verification. Under the hood this links a wallet to the account (a free signature),
 * but the person only sees "verify your voter identity". Renders nothing once the account is verified.
 */
export function VerifyIdentityCard({ className, compact = false }: { className?: string; compact?: boolean }) {
  const { hasWallet, isLinkingWallet, linkWallet } = useAuth();
  if (hasWallet) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-4 rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] p-4", className)} role="region" aria-label="Verify your voter identity">
      <span className="rounded-xl bg-amber-500/15 p-2.5 text-amber-300">
        <Fingerprint size={20} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-amber-100">Verify your voter identity</p>
        {!compact && (
          <p className="mt-0.5 text-sm text-amber-100/70">
            A one-time check so your ballot can be confirmed securely. You will approve a free signature. No payment, no transaction.
          </p>
        )}
      </div>
      <Button onClick={() => void linkWallet()} isLoading={isLinkingWallet} icon={<ShieldCheck size={16} />}>
        Verify identity
      </Button>
    </div>
  );
}
