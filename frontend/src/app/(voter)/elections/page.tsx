"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { GlassCard } from "@/components/ui/glass";
import { BallotBoxArt } from "@/components/ui/art";
import { ErrorState, Skeleton } from "@/components/ui/states";
import { Pagination, Tabs, type TabItem } from "@/components/ui/data";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { VoterElectionCard } from "@/components/election/VoterElectionCard";
import { useApi } from "@/hooks/useApi";
import { voterApi } from "@/lib/services";

type Filter = "all" | "active" | "upcoming" | "completed";
const TABS: TabItem<Filter>[] = [
  { id: "active", label: "Active" },
  { id: "upcoming", label: "Upcoming" },
  { id: "completed", label: "Completed" },
  { id: "all", label: "All" },
];
const EMPTY: Record<Filter, { title: string; body: string }> = {
  active: { title: "No active elections", body: "Nothing is open for voting right now. New elections will appear here when administrators publish them." },
  upcoming: { title: "No upcoming elections", body: "No elections have been scheduled yet." },
  completed: { title: "No completed elections", body: "Results will be listed here once an election has ended." },
  all: { title: "No elections yet", body: "No elections have been published yet." },
};

export default function VoterElectionsPage() {
  const [filter, setFilter] = useState<Filter>("active");
  const [page, setPage] = useState(1);
  const { data, error, isLoading, reload } = useApi(() => voterApi.elections({ phase: filter, page, limit: 9 }), [filter, page]);

  return (
    <>
      <PageHeader title="Elections" description="Vote in open elections, see what is coming up, and read the results of finished ones." />
      <Tabs label="Filter elections" items={TABS} active={filter} onChange={(id) => { setFilter(id); setPage(1); }} />

      <div className="mt-6">
        {error ? (
          <GlassCard><ErrorState message={error} onRetry={reload} /></GlassCard>
        ) : isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading elections">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}
          </div>
        ) : data && data.items.length > 0 ? (
          <>
            {/* key restarts the entrance animation whenever the filter or page changes */}
            <Stagger key={`${filter}-${page}`} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" stagger={0.06}>
              {data.items.map((e) => (
                <StaggerItem key={e.id}><VoterElectionCard election={e} /></StaggerItem>
              ))}
            </Stagger>
            <GlassCard className="mt-4"><Pagination pagination={data.pagination} onPageChange={setPage} /></GlassCard>
          </>
        ) : (
          <GlassCard className="flex flex-col items-center px-6 py-12 text-center">
            <BallotBoxArt className="h-32 w-40" />
            <h3 className="mt-3 text-base font-semibold text-zinc-50">{EMPTY[filter].title}</h3>
            <p className="mt-1 max-w-sm text-sm text-zinc-400">{EMPTY[filter].body}</p>
          </GlassCard>
        )}
      </div>
    </>
  );
}
