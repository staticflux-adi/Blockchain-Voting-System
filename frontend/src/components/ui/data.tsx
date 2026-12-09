"use client";

import { useId, type ReactNode } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { Pagination as PaginationInfo } from "@/types";

/* ---------------- Table ---------------- */

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th scope="col" className={cn("whitespace-nowrap bg-white/[0.03] px-5 py-3 text-xs font-semibold uppercase tracking-wide text-zinc-400", className)}>
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cn("border-t border-white/[0.07] px-5 py-3.5 align-middle text-zinc-200", className)}>{children}</td>;
}

/* ---------------- Pagination ---------------- */

export function Pagination({ pagination, onPageChange }: { pagination: PaginationInfo; onPageChange: (page: number) => void }) {
  if (pagination.totalPages <= 1) return null;
  const { page, totalPages, total, limit } = pagination;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between border-t border-white/[0.07] px-5 py-3">
      <p className="text-xs text-zinc-400">
        {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)} icon={<ChevronLeft size={14} />} aria-label="Previous page">
          Prev
        </Button>
        <span className="text-xs text-zinc-400">
          Page {page} of {totalPages}
        </span>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label="Next page">
          Next <ChevronRight size={14} />
        </Button>
      </div>
    </nav>
  );
}

/* ---------------- Tabs ---------------- */

export interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function Tabs<T extends string>({ items, active, onChange, label }: { items: TabItem<T>[]; active: T; onChange: (id: T) => void; label: string }) {
  // Unique per instance so two Tabs on one page do not share the sliding underline
  const underlineId = useId();
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-white/10">
      {items.map((item) => {
        const selected = item.id === active;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={selected}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative whitespace-nowrap px-4 py-2.5 text-sm font-medium transition-colors",
              selected ? "text-emerald-400" : "text-zinc-400 hover:text-zinc-100"
            )}
          >
            {item.label}
            {item.count !== undefined && <span className="ml-2 rounded-full bg-white/[0.06] px-2 py-0.5 text-xs text-zinc-300">{item.count}</span>}
            {selected && (
              <motion.span
                layoutId={`tab-underline-${underlineId}`}
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.8)]"
                transition={{ type: "spring", stiffness: 500, damping: 36 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
