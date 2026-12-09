"use client";

import Link from "next/link";
import { BadgeCheck, CalendarDays, CheckCircle2, Fingerprint, Mail, Vote } from "lucide-react";
import { Avatar, RoleBadge } from "@/components/layout/AccountMenu";
import { VerifyIdentityCard } from "@/components/auth/VerifyIdentityCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { AnimatedCounter, GlassCard } from "@/components/ui/glass";
import { PageEnter, StaggerItem } from "@/components/ui/motion";
import { Badge, Button } from "@/components/ui/primitives";
import { Skeleton } from "@/components/ui/states";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { voterApi } from "@/lib/services";
import { displayName, formatDate, voterId } from "@/lib/utils";

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="text-zinc-500">{icon}</span>
      <dt className="w-36 shrink-0 text-sm text-zinc-400">{label}</dt>
      <dd className="min-w-0 truncate text-sm font-medium text-zinc-100">{children}</dd>
    </div>
  );
}

export default function ProfilePage() {
  const { user, hasWallet } = useAuth();
  const { data, isLoading } = useApi(() => voterApi.dashboard(), []);
  const name = user?.name?.trim() || displayName(user);

  return (
    <PageEnter>
      <StaggerItem>
        <PageHeader title="Profile" description="Your account at a glance." actions={<Link href="/settings"><Button variant="secondary">Edit in settings</Button></Link>} />
      </StaggerItem>

      <StaggerItem className="mb-6"><VerifyIdentityCard /></StaggerItem>

      <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <StaggerItem>
          <GlassCard className="flex flex-col items-center p-8 text-center">
            <Avatar name={name} size={88} />
            <h2 className="mt-4 text-xl font-semibold text-zinc-50">{name}</h2>
            {user?.email && <p className="mt-0.5 text-sm text-zinc-400">{user.email}</p>}
            <div className="mt-3"><RoleBadge role={user?.role} /></div>
            <div className="mt-5">
              {hasWallet ? (
                <Badge tone="green"><BadgeCheck size={12} className="mr-1" aria-hidden /> Identity verified</Badge>
              ) : (
                <Badge tone="amber">Identity not verified yet</Badge>
              )}
            </div>
          </GlassCard>
        </StaggerItem>

        <div className="space-y-6">
          <StaggerItem>
            <GlassCard className="p-6">
              <h2 className="text-base font-semibold text-zinc-50">Participation</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <Vote size={18} className="text-emerald-400" aria-hidden />
                  {isLoading || !data ? <Skeleton className="mt-3 h-8 w-12" /> : <p className="mt-3 text-3xl font-semibold text-white"><AnimatedCounter value={data.counts.myVotes} /></p>}
                  <p className="mt-1 text-xs uppercase tracking-wider text-zinc-400">Elections participated</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <CheckCircle2 size={18} className="text-cyan-400" aria-hidden />
                  {isLoading || !data ? <Skeleton className="mt-3 h-8 w-12" /> : <p className="mt-3 text-3xl font-semibold text-white"><AnimatedCounter value={data.counts.myRegistrations} /></p>}
                  <p className="mt-1 text-xs uppercase tracking-wider text-zinc-400">Elections you are registered in</p>
                </div>
              </div>
            </GlassCard>
          </StaggerItem>

          <StaggerItem>
            <GlassCard className="p-6">
              <h2 className="text-base font-semibold text-zinc-50">Account details</h2>
              <dl className="mt-2 divide-y divide-white/[0.07]">
                <Row icon={<Fingerprint size={16} />} label="Voter ID">{voterId(user?.id)}</Row>
                <Row icon={<Mail size={16} />} label="Email">{user?.email ?? "—"}</Row>
                <Row icon={<CalendarDays size={16} />} label="Member since">{user ? formatDate(user.createdAt) : "—"}</Row>
              </dl>
            </GlassCard>
          </StaggerItem>
        </div>
      </div>
    </PageEnter>
  );
}
