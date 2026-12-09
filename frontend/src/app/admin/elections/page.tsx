"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PlusCircle, Search } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, Card, Input, PhaseBadge } from "@/components/ui/primitives";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/states";
import { Pagination, Table, Td, Th, Tabs, type TabItem } from "@/components/ui/data";
import { AddressLink } from "@/components/ui/chain";
import { useApi } from "@/hooks/useApi";
import { adminApi } from "@/lib/services";
import { formatDateTime } from "@/lib/utils";
import type { Phase } from "@/types";

type Filter = Phase | "all";
const TABS: TabItem<Filter>[] = [
  { id: "all", label: "All" },
  { id: "draft", label: "Draft" },
  { id: "upcoming", label: "Upcoming" },
  { id: "active", label: "Active" },
  { id: "completed", label: "Completed" },
];

export default function AdminElectionsPage() {
  const [phase, setPhase] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  // Debounce typing so each keystroke does not hit the API.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data, error, isLoading, reload } = useApi(
    () => adminApi.listElections({ phase: phase === "all" ? undefined : phase, q: search || undefined, page, limit: 10 }),
    [phase, search, page]
  );

  return (
    <>
      <PageHeader
        title="Elections"
        description="Every election on the platform, in any state."
        actions={
          <Link href="/admin/elections/new">
            <Button icon={<PlusCircle size={16} />}>Create election</Button>
          </Link>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-3">
          <Tabs
            label="Filter by status"
            items={TABS}
            active={phase}
            onChange={(id) => {
              setPhase(id);
              setPage(1);
            }}
          />
          <div className="relative w-full sm:w-64">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" aria-hidden />
            <Input
              aria-label="Search elections by title or contract address"
              placeholder="Search title or address"
              className="pl-8"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
        </div>

        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : isLoading ? (
          <SkeletonRows />
        ) : data && data.items.length > 0 ? (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Election</Th>
                  <Th>Status</Th>
                  <Th>Voting window</Th>
                  <Th>Candidates</Th>
                  <Th>Voters</Th>
                  <Th>Contract</Th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((e) => (
                  <tr key={e.id} className="hover:bg-white/[0.04]">
                    <Td>
                      <Link href={`/admin/elections/${e.id}`} className="font-medium text-zinc-50 hover:text-emerald-400">
                        {e.title}
                      </Link>
                    </Td>
                    <Td><PhaseBadge phase={e.phase} /></Td>
                    <Td className="whitespace-nowrap text-xs">
                      {formatDateTime(e.startTime)}
                      <br />
                      <span className="text-zinc-500">to {formatDateTime(e.endTime)}</span>
                    </Td>
                    <Td>{e.candidateCount}</Td>
                    <Td>{e.registrationCount}</Td>
                    <Td><AddressLink address={e.contractAddress} /></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pagination pagination={data.pagination} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState
            title={search || phase !== "all" ? "No elections match your filters" : "No elections yet"}
            description={search || phase !== "all" ? "Try a different filter or search term." : "Create your first election to get started."}
            action={
              !search && phase === "all" ? (
                <Link href="/admin/elections/new">
                  <Button size="sm" icon={<PlusCircle size={14} />}>Create election</Button>
                </Link>
              ) : undefined
            }
          />
        )}
      </Card>
    </>
  );
}
