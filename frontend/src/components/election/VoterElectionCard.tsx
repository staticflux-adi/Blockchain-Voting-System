"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, CalendarClock, CheckCircle2, Clock, Hourglass, Layers, UserX, Vote } from "lucide-react";
import { Badge, Button, PhaseBadge } from "@/components/ui/primitives";
import { CountdownBoxes, CountdownText } from "@/components/ui/glass";
import { ElectionArt } from "@/components/ui/art";
import { cn, formatDate, formatDateTime } from "@/lib/utils";
import type { VoterElection } from "@/types";

/** Where this person stands in the election: voted, pending, not registered, or still has to vote. */
export function ParticipationBadge({ e }: { e: VoterElection }) {
  if (e.voteStatus === "CONFIRMED")
    return (
      <Badge tone="green">
        <CheckCircle2 size={12} className="mr-1" aria-hidden /> You voted
      </Badge>
    );
  if (e.voteStatus === "PENDING")
    return (
      <Badge tone="amber">
        <Clock size={12} className="mr-1" aria-hidden /> Confirming
      </Badge>
    );
  if (!e.registered && (e.phase === "active" || e.phase === "upcoming"))
    return (
      <Badge tone="slate">
        <UserX size={12} className="mr-1" aria-hidden /> Not registered
      </Badge>
    );
  if (e.phase === "active" && e.canVote) return <Badge tone="cyan">Awaiting your vote</Badge>;
  if (e.phase === "upcoming" && e.registered)
    return (
      <Badge tone="cyan">
        <Hourglass size={12} className="mr-1" aria-hidden /> Registered
      </Badge>
    );
  return null;
}

function Cta({ e, size = "sm" }: { e: VoterElection; size?: "sm" | "md" }) {
  if (e.phase === "completed")
    return (
      <Link href={`/elections/${e.id}/results`}>
        <Button size={size} variant="secondary" icon={<ArrowRight size={14} />}>
          View results
        </Button>
      </Link>
    );
  if (e.canVote)
    return (
      <Link href={`/elections/${e.id}`}>
        <Button size={size} icon={<Vote size={14} />}>
          Cast vote
        </Button>
      </Link>
    );
  return (
    <Link href={`/elections/${e.id}`}>
      <Button size={size} variant="secondary">
        View details
      </Button>
    </Link>
  );
}

function TimingLine({ e }: { e: VoterElection }) {
  if (e.phase === "active")
    return (
      <p className="flex items-center gap-1.5 text-emerald-300">
        <Clock size={14} aria-hidden /> Ends in <CountdownText target={e.endTime} className="font-semibold" />
      </p>
    );
  if (e.phase === "upcoming")
    return (
      <p className="flex items-center gap-1.5 text-cyan-300">
        <Hourglass size={14} aria-hidden /> Starts in <CountdownText target={e.startTime} className="font-semibold" />
      </p>
    );
  return (
    <p className="flex items-center gap-1.5 text-zinc-400">
      <CalendarClock size={14} aria-hidden /> Ended {formatDateTime(e.endTime)}
    </p>
  );
}

export function VoterElectionCard({ election: e }: { election: VoterElection }) {
  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      className="glass glass-hover group flex h-full flex-col overflow-hidden rounded-2xl"
    >
      <div className="relative h-24 shrink-0 overflow-hidden">
        <ElectionArt seed={e.id} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" aria-hidden />
        <div className="absolute left-3 top-3">{e.category && <Badge tone="slate" className="bg-black/40 backdrop-blur">{e.category}</Badge>}</div>
        <div className="absolute right-3 top-3">
          <PhaseBadge phase={e.phase} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-semibold leading-snug text-zinc-50">{e.title}</h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-zinc-400">{e.description}</p>

        <div className="mt-4 space-y-1.5 text-xs">
          <TimingLine e={e} />
          <p className="flex items-center gap-1.5 text-zinc-400">
            <Layers size={14} aria-hidden /> {e.candidateCount} candidate{e.candidateCount === 1 ? "" : "s"}
            <span aria-hidden>·</span>
            {formatDate(e.startTime)} – {formatDate(e.endTime)}
          </p>
        </div>

        <div className="mt-5 flex flex-1 items-end justify-between gap-3">
          <ParticipationBadge e={e} />
          <div className="ml-auto">
            <Cta e={e} />
          </div>
        </div>
      </div>
    </motion.article>
  );
}

/** Large card for the election that needs the person's vote first. */
export function FeaturedElectionCard({ election: e }: { election: VoterElection }) {
  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ type: "spring", stiffness: 300, damping: 24 }}
      className={cn("glass relative overflow-hidden rounded-2xl border-emerald-500/25")}
    >
      <ElectionArt seed={e.id} className="absolute inset-0 h-full w-full opacity-60" />
      <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/90 via-zinc-950/70 to-zinc-950/30" aria-hidden />

      <div className="relative grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <PhaseBadge phase={e.phase} />
            {e.category && <Badge tone="slate">{e.category}</Badge>}
            <ParticipationBadge e={e} />
          </div>
          <h3 className="mt-3 text-xl font-semibold tracking-tight text-white">{e.title}</h3>
          <p className="mt-1.5 line-clamp-2 max-w-xl text-sm text-zinc-300">{e.description}</p>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-zinc-400">
            <Layers size={14} aria-hidden /> {e.candidateCount} candidate{e.candidateCount === 1 ? "" : "s"}
          </p>
          <div className="mt-5">
            <Cta e={e} size="md" />
          </div>
        </div>

        <div className="md:text-right">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-zinc-400">Voting closes in</p>
          <CountdownBoxes target={e.endTime} />
        </div>
      </div>
    </motion.article>
  );
}
