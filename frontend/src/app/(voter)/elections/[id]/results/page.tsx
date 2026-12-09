"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Lock, Trophy } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge, Card, CardHeader, ProgressBar, StatCard } from "@/components/ui/primitives";
import { EmptyState, ErrorState, InlineAlert, SkeletonRows } from "@/components/ui/states";
import { AddressLink, CandidateAvatar } from "@/components/ui/chain";
import { ResultsBarChart } from "@/components/charts/ResultsBarChart";
import { useApi } from "@/hooks/useApi";
import { voterApi } from "@/lib/services";
import { formatDateTime } from "@/lib/utils";

export default function ElectionResultsPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, isLoading, reload } = useApi(() => voterApi.results(id), [id]);

  const back = <Link href="/elections" className="inline-flex items-center gap-1 hover:text-emerald-400"><ArrowLeft size={14} /> All elections</Link>;

  if (isLoading) return <SkeletonRows rows={6} />;
  if (error || !data) return <Card><ErrorState message={error ?? "Results not found"} onRetry={reload} /></Card>;

  const { election } = data;

  if (!data.resultsAvailable) {
    return (
      <>
        <PageHeader eyebrow={back} title={election.title} description={election.description} />
        <Card>
          <EmptyState
            icon={<Lock size={22} />}
            title="Results are not published yet"
            description={`${data.message} Voting ${election.phase === "upcoming" ? "opens" : "closes"} on ${formatDateTime(election.phase === "upcoming" ? election.startTime : election.endTime)}.`}
          />
        </Card>
      </>
    );
  }

  const chartData = data.candidates.map((c) => ({ name: c.name, voteCount: c.voteCount }));

  return (
    <>
      <PageHeader eyebrow={back} title={election.title} description={election.description} actions={<Badge tone="cyan">Final results</Badge>} />

      {data.tied && (
        <div className="mb-4"><InlineAlert tone="blue">This election ended in a tie between {data.tiedCandidates.map((c) => c.name).join(" and ")}.</InlineAlert></div>
      )}
      {data.totals.votes === 0 && <div className="mb-4"><InlineAlert>No votes were cast in this election.</InlineAlert></div>}

      {data.winner && (
        <Card className="mb-6 flex items-center gap-4 border-emerald-500/30 bg-emerald-500/10 p-5">
          <span className="rounded-full bg-emerald-500/15 p-3 text-emerald-300"><Trophy size={22} aria-hidden /></span>
          <CandidateAvatar name={data.winner.name} ipfsHash={data.winner.ipfsPhotoHash} size={56} />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-300">Winner</p>
            <p className="text-xl font-bold text-zinc-50">{data.winner.name}</p>
            <p className="text-sm text-zinc-300">{data.winner.voteCount} votes · {data.winner.percent}%{data.winner.party ? ` · ${data.winner.party}` : ""}</p>
          </div>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total votes" value={data.totals.votes} />
        <StatCard label="Registered voters" value={data.totals.registered} />
        <StatCard label="Turnout" value={`${data.totals.turnoutPercent}%`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Ranking" />
          <ol className="divide-y divide-white/[0.07]">
            {data.candidates.map((c, i) => (
              <li key={c.onChainId} className="flex items-center gap-4 px-5 py-4">
                <span className="w-5 text-sm font-semibold text-zinc-500">{i + 1}</span>
                <CandidateAvatar name={c.name} ipfsHash={c.ipfsPhotoHash} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-zinc-50">{c.name}</p>
                  <div className="mt-1.5"><ProgressBar value={c.percent} label={`${c.name} share of votes`} /></div>
                </div>
                <span className="w-24 shrink-0 text-right text-sm text-zinc-300">{c.voteCount} · {c.percent}%</span>
              </li>
            ))}
          </ol>
        </Card>
        <Card>
          <CardHeader title="Votes per candidate" />
          <div className="p-4"><ResultsBarChart data={chartData} /></div>
        </Card>
      </div>

      <Card className="mt-6 p-5 text-sm text-zinc-300">
        <p className="font-medium text-zinc-50">Verify it yourself</p>
        <p className="mt-1">These numbers are read directly from the election contract, so anyone can confirm them independently.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-zinc-400">Contract:</span><AddressLink address={election.contractAddress} full className="break-all" /></div>
      </Card>
    </>
  );
}
