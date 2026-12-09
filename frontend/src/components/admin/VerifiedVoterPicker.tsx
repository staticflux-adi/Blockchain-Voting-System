"use client";

import { useEffect, useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { Button, Input } from "@/components/ui/primitives";
import { Skeleton } from "@/components/ui/states";
import { Pagination } from "@/components/ui/data";
import { useApi } from "@/hooks/useApi";
import { adminApi } from "@/lib/services";
import { shortAddress } from "@/lib/utils";

/**
 * Search people who verified their voter identity and add them to the voter list in one click.
 * `selected` is the set of lowercase wallet addresses already in the list.
 */
export function VerifiedVoterPicker({ selected, disabled, onAdd }: { selected: Set<string>; disabled?: boolean; onAdd: (wallets: string[]) => void }) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(input.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [input]);

  const { data, error, isLoading } = useApi(() => adminApi.verifiedVoters({ q: query || undefined, page, limit: 6 }), [query, page]);
  const addable = (data?.items ?? []).map((v) => v.walletAddress).filter((w): w is string => Boolean(w) && !selected.has((w as string).toLowerCase()));

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-zinc-100">Find verified voters</p>
          <p className="text-xs text-zinc-500">People who created an account and verified their identity.</p>
        </div>
        <div className="relative w-full sm:w-60">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" aria-hidden />
          <Input aria-label="Search verified voters" placeholder="Name or email" className="pl-8" value={input} disabled={disabled} onChange={(e) => setInput(e.target.value)} />
        </div>
      </div>

      <div className="mt-3">
        {error ? (
          <p className="py-4 text-center text-sm text-red-300">{error}</p>
        ) : isLoading ? (
          <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : data && data.items.length > 0 ? (
          <>
            <ul className="divide-y divide-white/[0.07]">
              {data.items.map((v) => {
                const wallet = v.walletAddress?.toLowerCase() ?? "";
                const added = selected.has(wallet);
                return (
                  <li key={v.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-100">{v.name || v.email || "Unnamed voter"}</p>
                      <p className="truncate text-xs text-zinc-500">
                        {v.email && <span>{v.email} · </span>}
                        <span className="font-mono">{shortAddress(v.walletAddress)}</span>
                      </p>
                    </div>
                    <Button size="sm" variant={added ? "ghost" : "secondary"} disabled={disabled || added} icon={added ? <Check size={14} /> : <Plus size={14} />} onClick={() => v.walletAddress && onAdd([v.walletAddress])}>
                      {added ? "Added" : "Add"}
                    </Button>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 flex items-center justify-between">
              <Button size="sm" variant="ghost" disabled={disabled || addable.length === 0} onClick={() => onAdd(addable)}>
                Add all on this page ({addable.length})
              </Button>
            </div>
            <Pagination pagination={data.pagination} onPageChange={setPage} />
          </>
        ) : (
          <p className="py-4 text-center text-sm text-zinc-500">{query ? "Nobody matches that search." : "No one has verified their identity yet."}</p>
        )}
      </div>
    </div>
  );
}
