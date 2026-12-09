"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ListChecks, Percent, PlusCircle, Radio, Users, Vote } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, Card, CardHeader } from "@/components/ui/primitives";
import { EmptyState, ErrorState, InlineAlert, Skeleton } from "@/components/ui/states";
import { DashboardStatCard, GlassCard, Timeline, type TimelineItem } from "@/components/ui/glass";
import { PageEnter, StaggerItem } from "@/components/ui/motion";
import { ResultsBarChart } from "@/components/charts/ResultsBarChart";
import { StatusDonutChart, TurnoutChart, VotesTimelineChart } from "@/components/charts/DashboardCharts";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/context/AuthContext";
import { adminApi } from "@/lib/services";
import { actorLabel, displayName, formatRelative } from "@/lib/utils";
import type { DashboardStats } from "@/types";

const ACTION_LABELS: Record<string, string> = {
  ELECTION_CREATED: "created an election",
  ELECTION_ACTIVATED: "activated an election",
  ELECTION_ENDED: "ended an election",
  ELECTION_METADATA_UPDATED: "edited election details",
  ELECTION_SETTINGS: "saved election settings",
  CANDIDATE_ADDED: "added a candidate",
  CANDIDATE_UPDATED: "updated a candidate",
  VOTERS_REGISTERED: "registered voters",
  ELECTION_STARTED_ONCHAIN: "started voting on-chain",
  ELECTION_PAUSED: "paused an election",
  ELECTION_RESUMED: "resumed an election",
  WALLET_LOGIN: "signed in",
  EMAIL_LOGIN: "signed in",
  ACCOUNT_REGISTERED: "created an account",
  WALLET_LINKED: "verified their identity",
  WALLET_LINKED_MERGED: "verified their identity",
};
const labelFor = (action: string) => ACTION_LABELS[action] ?? action.toLowerCase().replace(/_/g, " ");

/** Overall participation: votes cast across all tracked elections divided by registered voters in them. */
function participationRate(stats: DashboardStats | null): number | undefined {
  if (!stats) return undefined;
  const rows = stats.turnoutByElection;
  const registered = rows.reduce((sum, r) => sum + r.registered, 0);
  if (registered === 0) return 0;
  const votes = rows.reduce((sum, r) => sum + r.votes, 0);
  return Math.min(100, Math.round((votes / registered) * 100));
}

/** Per-candidate vote counts for one election (the "candidate performance" analytic). */
function CandidatePerformance({ stats }: { stats: DashboardStats | null }) {
  const options = stats?.turnoutByElection ?? [];
  const [selectedId, setSelectedId] = useState<string>("");

  useEffect(() => {
    if (!selectedId && options.length > 0) setSelectedId(options[0].id);
  }, [options, selectedId]);

  const { data, isLoading, error } = useApi(() => adminApi.overview(selectedId), [selectedId], { enabled: Boolean(selectedId) });
  const chartData = (data?.candidates ?? []).filter((c) => c.voteCount !== null).map((c) => ({ name: c.name, voteCount: c.voteCount as number }));

  return (
    <Card>
      <CardHeader
        title="Candidate performance"
        description="Votes per candidate in one election"
        action={
          options.length > 0 && (
            <select
              aria-label="Choose an election"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="max-w-[12rem] rounded-lg border border-white/15 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-400/60"
            >
              {options.map((o) => (
                <option key={o.id} value={o.id}>{o.title}</option>
              ))}
            </select>
          )
        }
      />
      <div className="p-4">
        {options.length === 0 ? (
          <EmptyState title="No elections to compare" description="Candidate results appear once an election has been activated." />
        ) : isLoading ? (
          <Skeleton className="h-64" />
        ) : error ? (
          <p className="py-10 text-center text-sm text-red-300">{error}</p>
        ) : chartData.length > 0 ? (
          <ResultsBarChart data={chartData} />
        ) : (
          <EmptyState title="No data yet" description="Counts are read from the blockchain and may be unavailable for a moment." />
        )}
      </div>
    </Card>
  );
}

export default function AdminOverviewPage() {
  const { user } = useAuth();
  // Live tallies: refresh every 30s while the tab is visible.
  const { data, error, isLoading, reload } = useApi(() => adminApi.stats(), [], { refreshMs: 30_000 });
  const rate = participationRate(data);

  const activity: TimelineItem[] = (data?.recentActivity ?? []).slice(0, 8).map((a) => ({
    id: a.id,
    title: (
      <>
        <span className="text-zinc-400">{actorLabel(a.actor)}</span> {labelFor(a.action)}
      </>
    ),
    subtitle: a.election ? <Link href={`/admin/elections/${a.election.id}`} className="font-medium text-emerald-400 hover:underline">{a.election.title}</Link> : undefined,
    meta: <time dateTime={a.createdAt}>{formatRelative(a.createdAt)}</time>,
    status: "success",
  }));

  return (
    <PageEnter className="space-y-6">
      <StaggerItem>
        <PageHeader
          eyebrow={`Welcome back, ${displayName(user)} 👋`}
          title="Admin overview"
          description="Elections, voters and participation across the platform. Vote totals are read from the blockchain."
          actions={
            <Link href="/admin/elections/new">
              <Button icon={<PlusCircle size={16} />}>Create election</Button>
            </Link>
          }
        />
      </StaggerItem>

      {error && !data ? (
        <GlassCard><ErrorState message={error} onRetry={reload} /></GlassCard>
      ) : (
        <>
          {data?.votes.source === "database" && (
            <InlineAlert>The blockchain RPC could not be reached, so vote totals are shown from indexed records and may lag behind.</InlineAlert>
          )}
          {data?.votes.partial && <InlineAlert>Some elections could not be read from the chain just now, so the vote total may be incomplete.</InlineAlert>}

          <StaggerItem>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <DashboardStatCard label="Total elections" description={data ? `${data.elections.draft} draft · ${data.elections.upcoming} upcoming` : "All states"} value={data?.elections.total} icon={<ListChecks size={26} />} tone="cyan" href="/admin/elections" isLoading={isLoading} />
              <DashboardStatCard label="Active now" description="Open for voting" value={data?.elections.active} icon={<Radio size={26} />} tone="emerald" href="/admin/elections" isLoading={isLoading} />
              <DashboardStatCard label="Completed" description="Results published" value={data?.elections.completed} icon={<CheckCircle2 size={26} />} tone="amber" href="/admin/elections" isLoading={isLoading} />
              <DashboardStatCard label="Registered voters" description="Unique voting accounts" value={data?.voters.uniqueRegistered} icon={<Users size={26} />} tone="cyan" isLoading={isLoading} />
              <DashboardStatCard label="Votes cast" description="Confirmed on the blockchain" value={data?.votes.totalCast} icon={<Vote size={26} />} tone="emerald" isLoading={isLoading} />
              <DashboardStatCard label="Participation rate" description="Votes as a share of registered voters (%)" value={rate} icon={<Percent size={26} />} tone="amber" isLoading={isLoading} />
            </div>
          </StaggerItem>

          <StaggerItem>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader title="Votes over time" description="Confirmed votes per day, last 14 days" />
                <div className="p-4">{isLoading ? <Skeleton className="h-64" /> : data && <VotesTimelineChart data={data.votesTimeline} />}</div>
              </Card>
              <Card>
                <CardHeader title="Election status" description="How elections are distributed" />
                <div className="p-4">
                  {isLoading || !data ? (
                    <Skeleton className="h-52" />
                  ) : data.elections.total === 0 ? (
                    <EmptyState title="No elections yet" description="Create your first election to see the breakdown." />
                  ) : (
                    <StatusDonutChart
                      data={[
                        { name: "Active", value: data.elections.active, color: "#10B981" },
                        { name: "Upcoming", value: data.elections.upcoming, color: "#06B6D4" },
                        { name: "Completed", value: data.elections.completed, color: "#F59E0B" },
                        { name: "Draft", value: data.elections.draft, color: "#71717A" },
                        { name: "Cancelled", value: data.elections.cancelled, color: "#EF4444" },
                      ]}
                    />
                  )}
                </div>
              </Card>
              <Card>
                <CardHeader title="Participation by election" description="Votes cast as a share of registered voters" />
                <div className="p-4">
                  {isLoading ? (
                    <Skeleton className="h-64" />
                  ) : data && data.turnoutByElection.length > 0 ? (
                    <TurnoutChart data={data.turnoutByElection} />
                  ) : (
                    <EmptyState title="No participation data yet" description="Participation appears once an election has been activated." />
                  )}
                </div>
              </Card>
              <CandidatePerformance stats={data} />
            </div>
          </StaggerItem>

          <StaggerItem>
            <GlassCard className="p-6">
              <h2 className="mb-5 text-base font-semibold text-zinc-50">Recent activity</h2>
              {isLoading ? (
                <div className="space-y-4" role="status" aria-label="Loading activity">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)}</div>
              ) : activity.length > 0 ? (
                <Timeline items={activity} />
              ) : (
                <EmptyState title="No activity yet" description="Actions such as creating an election will show up here." />
              )}
            </GlassCard>
          </StaggerItem>
        </>
      )}
    </PageEnter>
  );
}
