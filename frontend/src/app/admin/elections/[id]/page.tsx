"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarClock, Users, Vote } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardHeader, PhaseBadge, StatCard, TxStatusBadge, Badge } from "@/components/ui/primitives";
import { EmptyState, ErrorState, InlineAlert, SkeletonRows } from "@/components/ui/states";
import { Pagination, Table, Tabs, Td, Th, type TabItem } from "@/components/ui/data";
import { AddressLink, TxLink } from "@/components/ui/chain";
import { ResultsBarChart } from "@/components/charts/ResultsBarChart";
import { ElectionControls } from "@/components/admin/ElectionControls";
import { CandidateManager } from "@/components/admin/CandidateManager";
import { VotersPanel } from "@/components/admin/VotersPanel";
import { useApi } from "@/hooks/useApi";
import { adminApi } from "@/lib/services";
import { actorLabel, formatDateTime, formatRelative } from "@/lib/utils";
import type { ElectionOverview } from "@/types";

type TabId = "overview" | "voters" | "votes" | "transactions";
const TABS: TabItem<TabId>[] = [
  { id: "overview", label: "Overview" },
  { id: "voters", label: "Voters" },
  { id: "votes", label: "Votes" },
  { id: "transactions", label: "Transactions" },
];

export default function AdminElectionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<TabId>("overview");
  // "Live vote count": refresh every 15s while the tab is visible (the backend caches chain reads for 15s).
  const { data, error, isLoading, reload } = useApi(() => adminApi.overview(id), [id], { refreshMs: 15_000 });

  if (isLoading) return <SkeletonRows rows={6} />;
  if (error || !data) return <Card><ErrorState message={error ?? "Election not found"} onRetry={reload} /></Card>;

  const { election } = data;

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/admin/elections" className="inline-flex items-center gap-1 hover:text-emerald-400"><ArrowLeft size={14} /> All elections</Link>}
        title={election.title}
        description={election.description}
        actions={<PhaseBadge phase={election.phase} />}
      />

      {!data.chain.ok && <div className="mb-4"><InlineAlert>Live vote counts are unavailable because the blockchain could not be read: {data.chain.error}</InlineAlert></div>}

      <Tabs label="Election sections" items={TABS} active={tab} onChange={setTab} />

      <div className="mt-6 space-y-6">
        {tab === "overview" && <OverviewTab data={data} onChanged={reload} />}
        {tab === "voters" && <VotersPanel overview={data} onChanged={reload} />}
        {tab === "votes" && <VotesTab electionId={election.id} />}
        {tab === "transactions" && <TransactionsTab data={data} />}
      </div>
    </>
  );
}

function OverviewTab({ data, onChanged }: { data: ElectionOverview; onChanged: () => void }) {
  const { election, stats, candidates } = data;
  const chartData = candidates.filter((c) => c.voteCount !== null).map((c) => ({ name: c.name, voteCount: c.voteCount as number }));

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Votes cast" value={stats.totalVotes ?? "—"} icon={<Vote size={18} />} hint="Read from the blockchain" />
        <StatCard label="Registered voters" value={stats.registeredOnChain ?? stats.registeredInDatabase} icon={<Users size={18} />} hint={stats.registeredOnChain !== null && stats.registeredOnChain !== stats.registeredInDatabase ? `${stats.registeredInDatabase} in database` : undefined} />
        <StatCard label="Turnout" value={stats.turnoutPercent !== null ? `${stats.turnoutPercent}%` : "—"} icon={<Users size={18} />} />
        <StatCard label="Closes" value={<span className="text-xl">{formatRelative(election.endTime)}</span>} icon={<CalendarClock size={18} />} hint={formatDateTime(election.endTime)} />
      </div>

      <ElectionControls overview={data} onChanged={onChanged} />

      <div className="grid gap-6 xl:grid-cols-2">
        <CandidateManager overview={data} onChanged={onChanged} />
        <div className="space-y-6">
          <Card>
            <CardHeader title="Live results" description="Votes per candidate" />
            <div className="p-4">{chartData.length > 0 ? <ResultsBarChart data={chartData} /> : <EmptyState title="No data" description="Results appear once candidates are on-chain." />}</div>
          </Card>
          <Card>
            <CardHeader title="Blockchain details" />
            <dl className="space-y-3 p-5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2"><dt className="text-zinc-400">Contract address</dt><dd><AddressLink address={election.contractAddress} full className="break-all" /></dd></div>
              <div className="flex flex-wrap items-center justify-between gap-2"><dt className="text-zinc-400">Created by</dt><dd>{election.creator.walletAddress ? <AddressLink address={election.creator.walletAddress} /> : <span className="text-zinc-300">—</span>}</dd></div>
              <div className="flex flex-wrap items-center justify-between gap-2"><dt className="text-zinc-400">On-chain state</dt><dd><Badge tone="cyan">{stats.chainState ?? "Unknown"}</Badge></dd></div>
              {election.settings?.category && <div className="flex flex-wrap items-center justify-between gap-2"><dt className="text-zinc-400">Category</dt><dd><Badge tone="slate">{election.settings.category}</Badge></dd></div>}
              <div className="flex flex-wrap items-center justify-between gap-2"><dt className="text-zinc-400">Voting window</dt><dd className="text-right text-xs">{formatDateTime(election.startTime)}<br />to {formatDateTime(election.endTime)}</dd></div>
            </dl>
          </Card>
        </div>
      </div>

      {election.settings?.rules && (
        <Card>
          <CardHeader title="Voting rules" description="Shown to voters before they cast a ballot" />
          <p className="whitespace-pre-line p-5 text-sm text-zinc-300">{election.settings.rules}</p>
        </Card>
      )}

      <Card>
        <CardHeader title="Activity" description="Audit log for this election" />
        {data.activity.length === 0 ? <EmptyState title="No activity yet" /> : (
          <ul className="divide-y divide-white/[0.07]">
            {data.activity.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                <span className="text-zinc-200"><span className="text-xs text-zinc-400">{actorLabel(a.actor)}</span> · {a.action.toLowerCase().replace(/_/g, " ")}</span>
                <time dateTime={a.createdAt} className="text-xs text-zinc-500">{formatRelative(a.createdAt)}</time>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function VotesTab({ electionId }: { electionId: string }) {
  const [page, setPage] = useState(1);
  const { data, error, isLoading, reload } = useApi(() => adminApi.votes(electionId, { page, limit: 10 }), [electionId, page], { refreshMs: 15_000 });

  return (
    <Card>
      <CardHeader title="Votes" description="Who has voted and when. Which candidate each wallet chose is never stored." />
      {error ? <ErrorState message={error} onRetry={reload} /> : isLoading ? <SkeletonRows /> : data && data.items.length > 0 ? (
        <>
          <Table>
            <thead><tr><Th>Voter</Th><Th>Transaction</Th><Th>Block</Th><Th>Status</Th><Th>Time</Th></tr></thead>
            <tbody>
              {data.items.map((v) => (
                <tr key={v.id}>
                  <Td><AddressLink address={v.walletAddress} /></Td>
                  <Td><TxLink hash={v.txHash} /></Td>
                  <Td>{v.blockNumber ?? "—"}</Td>
                  <Td><TxStatusBadge status={v.status} /></Td>
                  <Td className="whitespace-nowrap text-xs">{formatDateTime(v.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination pagination={data.pagination} onPageChange={setPage} />
        </>
      ) : <EmptyState title="No votes yet" description="Votes appear here once voters submit their transactions." />}
    </Card>
  );
}

function TransactionsTab({ data }: { data: ElectionOverview }) {
  return (
    <Card>
      <CardHeader title="Blockchain transactions" description="Most recent 50 transactions recorded for this election." />
      {data.transactions.length === 0 ? <EmptyState title="No transactions recorded" /> : (
        <Table>
          <thead><tr><Th>Type</Th><Th>Hash</Th><Th>Sender</Th><Th>Block</Th><Th>Status</Th><Th>Time</Th></tr></thead>
          <tbody>
            {data.transactions.map((t) => (
              <tr key={t.id}>
                <Td>{t.txType.replace(/_/g, " ").toLowerCase()}</Td>
                <Td><TxLink hash={t.txHash} /></Td>
                <Td><AddressLink address={t.user.walletAddress} /></Td>
                <Td>{t.blockNumber ?? "—"}</Td>
                <Td><TxStatusBadge status={t.status} /></Td>
                <Td className="whitespace-nowrap text-xs">{formatDateTime(t.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
