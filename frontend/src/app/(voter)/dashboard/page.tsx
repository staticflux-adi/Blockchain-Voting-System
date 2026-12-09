"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CalendarClock, CheckCircle2, Fingerprint, Radio, Vote } from "lucide-react";
import { VerifyIdentityCard } from "@/components/auth/VerifyIdentityCard";
import { FeaturedElectionCard, VoterElectionCard } from "@/components/election/VoterElectionCard";
import { BallotBoxArt, HexCubeArt, ShieldHeroArt } from "@/components/ui/art";
import { AnimatedCounter, DashboardStatCard, GlassCard, Timeline, TimelineItem, TrustBadge } from "@/components/ui/glass";
import { PageEnter, Stagger, StaggerItem } from "@/components/ui/motion";
import { Button } from "@/components/ui/primitives";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { TxLink } from "@/components/ui/chain";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/context/AuthContext";
import { voterApi } from "@/lib/services";
import { displayName, formatDateTime, voterId } from "@/lib/utils";
import type { VoteHistoryItem, VoterDashboard } from "@/types";

const TRUST_ITEMS = ["Vote encrypted", "Blockchain verified", "Tamper resistant", "Transparent results"];

const STATUS_MAP = { CONFIRMED: "success", PENDING: "pending", FAILED: "error" } as const;

function toTimeline(votes: VoteHistoryItem[]): TimelineItem[] {
  return votes.map((v) => ({
    id: v.id,
    title: v.status === "CONFIRMED" ? `Vote confirmed: ${v.election.title}` : v.status === "PENDING" ? `Vote awaiting confirmation: ${v.election.title}` : `Vote failed: ${v.election.title}`,
    subtitle: <TxLink hash={v.txHash} />,
    meta: <span>{formatDateTime(v.createdAt)}</span>,
    status: STATUS_MAP[v.status],
  }));
}

/* ------------------------------------------------------------------ */

function Hero({ data, isLoading }: { data: VoterDashboard | null; isLoading: boolean }) {
  const { user } = useAuth();
  const waiting = data?.awaitingMyVote.length ?? 0;

  return (
    <GlassCard className="relative overflow-hidden p-6 sm:p-8">
      <div className="pointer-events-none absolute -right-10 -top-10 opacity-60" aria-hidden>
        <ShieldHeroArt className="h-72 w-72 sm:h-80 sm:w-80" />
      </div>
      <div className="relative max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Welcome back, {displayName(user)} <span aria-hidden>👋</span>
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-2.5 text-sm">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-zinc-200">
            <Fingerprint size={14} className="text-emerald-400" aria-hidden /> Voter ID <span className="font-mono font-medium text-white">{voterId(user?.id)}</span>
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-zinc-200">
            <CheckCircle2 size={14} className="text-emerald-400" aria-hidden /> Elections participated{" "}
            {isLoading || !data ? <Skeleton className="inline-block h-4 w-6 align-middle" /> : <span className="font-semibold text-white"><AnimatedCounter value={data.counts.myVotes} /></span>}
          </span>
        </div>

        <p className="mt-5 text-zinc-300" aria-live="polite">
          {isLoading || !data
            ? "Checking for elections that need your vote…"
            : waiting > 0
              ? `${waiting} election${waiting === 1 ? " is" : "s are"} waiting for your participation.`
              : "You are all caught up. New elections will show up here."}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {waiting > 0 ? (
            <Link href={`/elections/${data?.awaitingMyVote[0].id}`}>
              <Button icon={<Vote size={16} />}>Vote now</Button>
            </Link>
          ) : null}
          <Link href="/elections">
            <Button variant="secondary" icon={<ArrowRight size={16} />}>Browse elections</Button>
          </Link>
        </div>
      </div>
    </GlassCard>
  );
}

function SecurityCard() {
  return (
    <GlassCard className="relative overflow-hidden p-6">
      <div className="pointer-events-none absolute -bottom-6 -right-6 opacity-80" aria-hidden>
        <HexCubeArt className="h-44 w-44" />
      </div>
      <h2 className="relative text-base font-semibold text-zinc-50">Your vote is protected</h2>
      <p className="relative mt-1 max-w-[16rem] text-sm text-zinc-400">Security that does not depend on trusting anyone, including us.</p>
      <ul className="relative mt-5 space-y-3.5">
        {TRUST_ITEMS.map((item, i) => (
          <TrustBadge key={item} delay={0.15 + i * 0.3}>
            {item}
          </TrustBadge>
        ))}
      </ul>
    </GlassCard>
  );
}

function ActiveElections({ data, isLoading }: { data: VoterDashboard | null; isLoading: boolean }) {
  const [featured, ...rest] = data?.awaitingMyVote ?? [];
  const activeButNothingToDo = (data?.counts.active ?? 0) > 0;

  return (
    <section aria-labelledby="active-heading">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="active-heading" className="text-lg font-semibold text-zinc-50">Active elections</h2>
        <Link href="/elections" className="text-sm font-medium text-emerald-400 hover:underline">View all</Link>
      </div>

      {isLoading ? (
        <div className="space-y-4" role="status" aria-label="Loading elections">
          <Skeleton className="h-52 rounded-2xl" />
          <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-64 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>
        </div>
      ) : featured ? (
        <Stagger className="space-y-4">
          <StaggerItem><FeaturedElectionCard election={featured} /></StaggerItem>
          {rest.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              {rest.map((e) => (
                <StaggerItem key={e.id}><VoterElectionCard election={e} /></StaggerItem>
              ))}
            </div>
          )}
        </Stagger>
      ) : (
        <GlassCard className="flex flex-col items-center px-6 py-12 text-center">
          <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}>
            <BallotBoxArt className="h-40 w-48" />
          </motion.div>
          <h3 className="mt-4 text-lg font-semibold text-zinc-50">
            {activeButNothingToDo ? "Nothing waiting for your vote" : "No active elections"}
          </h3>
          <p className="mt-1.5 max-w-sm text-sm text-zinc-400">
            {activeButNothingToDo
              ? "You have voted in every open election you are registered for, or you are not on the voter list for the ones that are open."
              : "New elections will appear here when administrators publish them."}
          </p>
          <Link href="/elections" className="mt-5">
            <Button variant="secondary">See upcoming and past elections</Button>
          </Link>
        </GlassCard>
      )}
    </section>
  );
}

export default function VoterDashboardPage() {
  const { data, error, isLoading, reload } = useApi(() => voterApi.dashboard(), [], { refreshMs: 60_000 });

  if (error && !data) {
    return <GlassCard><ErrorState message={error} onRetry={reload} /></GlassCard>;
  }

  return (
    <PageEnter className="space-y-6">
      <StaggerItem><VerifyIdentityCard /></StaggerItem>
      <StaggerItem><Hero data={data} isLoading={isLoading} /></StaggerItem>

      <StaggerItem>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <DashboardStatCard label="Active elections" description="Open for voting now" value={data?.counts.active} icon={<Radio size={26} />} tone="emerald" href="/elections" isLoading={isLoading} />
          <DashboardStatCard label="Upcoming" description="Starting soon" value={data?.counts.upcoming} icon={<CalendarClock size={26} />} tone="cyan" href="/elections" isLoading={isLoading} />
          <DashboardStatCard label="Completed" description="Results available" value={data?.counts.completed} icon={<CheckCircle2 size={26} />} tone="amber" href="/elections" isLoading={isLoading} />
          <DashboardStatCard label="Votes cast" description={data ? `Registered in ${data.counts.myRegistrations}` : "Your participation"} value={data?.counts.myVotes} icon={<Vote size={26} />} tone="emerald" href="/history" isLoading={isLoading} />
        </div>
      </StaggerItem>

      <StaggerItem>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <ActiveElections data={data} isLoading={isLoading} />
          <div className="space-y-6">
            <SecurityCard />
          </div>
        </div>
      </StaggerItem>

      <StaggerItem>
        <GlassCard className="p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-50">Recent activity</h2>
            <Link href="/history" className="text-sm font-medium text-emerald-400 hover:underline">View all</Link>
          </div>
          {isLoading ? (
            <div className="space-y-4" role="status" aria-label="Loading activity">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)}
            </div>
          ) : data && data.recentVotes.length > 0 ? (
            <Timeline items={toTimeline(data.recentVotes)} />
          ) : (
            <p className="py-6 text-center text-sm text-zinc-400">No activity yet. Your votes will appear here once you take part in an election.</p>
          )}
        </GlassCard>
      </StaggerItem>
    </PageEnter>
  );
}
