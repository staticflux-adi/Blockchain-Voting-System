"use client";

import Link from "next/link";
import { History as HistoryIcon } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, TxStatusBadge } from "@/components/ui/primitives";
import { GlassCard, Timeline, type TimelineItem } from "@/components/ui/glass";
import { BallotBoxArt } from "@/components/ui/art";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { TxLink } from "@/components/ui/chain";
import { useApi } from "@/hooks/useApi";
import { voterApi } from "@/lib/services";
import { formatDateTime } from "@/lib/utils";
import type { TxStatus } from "@/types";

const STATUS: Record<TxStatus, TimelineItem["status"]> = { CONFIRMED: "success", PENDING: "pending", FAILED: "error" };
const VERIFY_TEXT: Record<TxStatus, string> = {
  CONFIRMED: "Verified on the blockchain",
  PENDING: "Waiting for blockchain confirmation",
  FAILED: "Not recorded. You can try again if the election is still open.",
};

export default function VotingHistoryPage() {
  const { data, error, isLoading, reload } = useApi(() => voterApi.history(), []);

  const items: TimelineItem[] = (data ?? []).map((v) => ({
    id: v.id,
    title: v.election.title,
    subtitle: (
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>{VERIFY_TEXT[v.status]}</span>
        <TxLink hash={v.txHash} />
        {v.blockNumber != null && <span className="text-zinc-500">Block {v.blockNumber}</span>}
      </span>
    ),
    meta: (
      <span className="flex items-center gap-3">
        <TxStatusBadge status={v.status} />
        <span className="whitespace-nowrap">{formatDateTime(v.createdAt)}</span>
      </span>
    ),
    action: (
      <Link href={`/elections/${v.election.id}/results`}>
        <Button size="sm" variant="ghost">Results</Button>
      </Link>
    ),
    status: STATUS[v.status],
  }));

  return (
    <>
      <PageHeader title="Voting history" description="Every ballot you have cast. Each transaction can be checked independently on a block explorer, and your choice is never stored by this app." />
      <GlassCard className="p-6">
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : isLoading ? (
          <div className="space-y-4" role="status" aria-label="Loading history">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : items.length > 0 ? (
          <Timeline items={items} />
        ) : (
          <div className="flex flex-col items-center py-10 text-center">
            <BallotBoxArt className="h-32 w-40" />
            <h3 className="mt-3 flex items-center gap-2 text-base font-semibold text-zinc-50"><HistoryIcon size={16} aria-hidden /> You have not voted yet</h3>
            <p className="mt-1 max-w-sm text-sm text-zinc-400">Once you vote, your confirmation will be listed here.</p>
            <Link href="/elections" className="mt-5"><Button size="sm">Find an election</Button></Link>
          </div>
        )}
      </GlassCard>
    </>
  );
}
