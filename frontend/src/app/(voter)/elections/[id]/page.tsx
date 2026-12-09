"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, Check, Clock, Lock, ShieldCheck, Vote } from "lucide-react";
import { VerifyIdentityCard } from "@/components/auth/VerifyIdentityCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge, Button, PhaseBadge } from "@/components/ui/primitives";
import { AnimatedCheck, CountdownBoxes, GlassCard } from "@/components/ui/glass";
import { CandidateAvatar, TxLink } from "@/components/ui/chain";
import { ConfirmDialog } from "@/components/ui/Modal";
import { ErrorState, InlineAlert, Skeleton } from "@/components/ui/states";
import { PageEnter, StaggerItem } from "@/components/ui/motion";
import { ParticipationBadge } from "@/components/election/VoterElectionCard";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import { castVote, checkHasVoted } from "@/lib/contract";
import { requestWalletSigner } from "@/lib/metamask";
import { voterApi } from "@/lib/services";
import { cn, formatDateTime, getErrorMessage, shortAddress } from "@/lib/utils";
import type { BallotCandidate } from "@/types";

type VoteStage = "idle" | "signing" | "recording" | "done";

export default function VotingPage() {
  const { id } = useParams<{ id: string }>();
  const { address, hasWallet } = useAuth();
  const { data: election, error, isLoading, reload } = useApi(() => voterApi.election(id), [id]);

  const [selected, setSelected] = useState<number | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [stage, setStage] = useState<VoteStage>("idle");
  const [txHash, setTxHash] = useState<string | null>(null);
  const [votedOnChain, setVotedOnChain] = useState(false);

  // The contract is the source of truth for "has this wallet voted". Best effort: it needs a browser wallet to read.
  useEffect(() => {
    if (!election || !address) return;
    let cancelled = false;
    checkHasVoted(election.contractAddress, address)
      .then((voted: boolean) => !cancelled && setVotedOnChain(Boolean(voted)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [election, address]);

  const submitVote = useCallback(async () => {
    if (!election || selected === null || !address) return;
    setConfirmOpen(false);
    setStage("signing");
    try {
      // The wallet must be the one that was verified on this account, otherwise the contract would reject it as not registered.
      const { address: current } = await requestWalletSigner();
      if (current.toLowerCase() !== address.toLowerCase()) {
        throw new Error(`Switch to your verified account (${shortAddress(address)}) in your wallet, then try again.`);
      }

      // 1) Direct, trustless on-chain transaction signed by the voter's own wallet. It does NOT go through the backend.
      const result = await castVote(election.contractAddress, selected);
      setTxHash(result.txHash);
      setStage("recording");

      // 2) Best-effort notification so the history shows it instantly. The choice is never sent.
      try {
        await api.post("/votes/record", { electionId: election.id, txHash: result.txHash });
      } catch (err) {
        toast.warning(`Your vote is on the blockchain, but it may take a moment to appear in your history. ${getErrorMessage(err, "")}`.trim());
      }
      setStage("done");
      setVotedOnChain(true);
      toast.success("Your vote has been recorded");
    } catch (err) {
      setStage("idle");
      toast.error(getErrorMessage(err, "Your vote could not be submitted. Please try again."));
    }
  }, [election, selected, address]);

  /* ---------------- loading / error ---------------- */
  if (isLoading) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading election">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
    );
  }
  if (error || !election) return <GlassCard><ErrorState message={error ?? "Election not found"} onRetry={reload} /></GlassCard>;

  const back = <Link href="/elections" className="inline-flex items-center gap-1 hover:text-emerald-400"><ArrowLeft size={14} /> All elections</Link>;
  const hasVoted = election.voted || votedOnChain || stage === "done";
  const selectedCandidate = election.candidates.find((c) => c.onChainId === selected) ?? null;
  const busy = stage === "signing" || stage === "recording";

  const header = (
    <PageHeader
      eyebrow={back}
      title={election.title}
      description={election.description}
      actions={
        <>
          {election.category && <Badge tone="slate">{election.category}</Badge>}
          <PhaseBadge phase={election.phase} />
          <ParticipationBadge e={election} />
        </>
      }
    />
  );

  /* ---------------- already voted ---------------- */
  if (hasVoted) {
    return (
      <PageEnter>
        <StaggerItem>{header}</StaggerItem>
        <StaggerItem>
          <GlassCard className="mx-auto max-w-xl border-emerald-500/30 p-8 text-center">
            <div className="mx-auto flex w-fit"><AnimatedCheck size={64} /></div>
            <h2 className="mt-4 text-xl font-semibold text-zinc-50">Your vote has been recorded</h2>
            <p className="mt-1.5 text-sm text-zinc-400">It is sealed on the blockchain. Nobody, including us, can see who you voted for.</p>
            {txHash && <div className="mt-4 flex justify-center"><TxLink hash={txHash} /></div>}
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/history"><Button variant="secondary">View voting history</Button></Link>
              <Link href="/dashboard"><Button>Back to dashboard</Button></Link>
            </div>
          </GlassCard>
        </StaggerItem>
      </PageEnter>
    );
  }

  /* ---------------- not open for this person ---------------- */
  let blocker: React.ReactNode = null;
  if (election.phase === "upcoming") {
    blocker = (
      <GlassCard className="flex flex-col items-center gap-4 p-8 text-center">
        <Clock size={26} className="text-cyan-400" aria-hidden />
        <div>
          <h2 className="text-lg font-semibold text-zinc-50">Voting has not opened yet</h2>
          <p className="mt-1 text-sm text-zinc-400">Opens {formatDateTime(election.startTime)}.</p>
        </div>
        <CountdownBoxes target={election.startTime} />
      </GlassCard>
    );
  } else if (election.phase === "completed" || election.phase === "cancelled") {
    blocker = (
      <GlassCard className="flex flex-col items-center gap-3 p-8 text-center">
        <Lock size={26} className="text-amber-400" aria-hidden />
        <h2 className="text-lg font-semibold text-zinc-50">{election.phase === "cancelled" ? "This election was cancelled" : "Voting has closed"}</h2>
        {election.phase === "completed" && <Link href={`/elections/${election.id}/results`}><Button>View results</Button></Link>}
      </GlassCard>
    );
  } else if (!election.registered) {
    blocker = <InlineAlert>You are not on the voter list for this election. If you think this is a mistake, contact the election administrator.</InlineAlert>;
  }

  return (
    <PageEnter>
      <StaggerItem>{header}</StaggerItem>

      {election.rules && (
        <StaggerItem className="mb-6">
          <GlassCard className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-50"><ShieldCheck size={16} className="text-emerald-400" aria-hidden /> Voting rules</h2>
            <p className="mt-2 whitespace-pre-line text-sm text-zinc-300">{election.rules}</p>
          </GlassCard>
        </StaggerItem>
      )}

      {blocker ? (
        <StaggerItem>{blocker}</StaggerItem>
      ) : (
        <>
          {!hasWallet && <StaggerItem className="mb-6"><VerifyIdentityCard /></StaggerItem>}

          <StaggerItem>
            <h2 className="mb-3 text-base font-semibold text-zinc-50">Choose one candidate</h2>
            {election.candidates.length === 0 ? (
              <InlineAlert>No candidates are available for this election yet.</InlineAlert>
            ) : (
              <div role="radiogroup" aria-label="Candidates" className="grid gap-3 md:grid-cols-2">
                {election.candidates.map((c) => (
                  <CandidateOption key={c.onChainId} candidate={c} selected={selected === c.onChainId} disabled={busy || !hasWallet} onSelect={() => setSelected(c.onChainId)} />
                ))}
              </div>
            )}
          </StaggerItem>

          <StaggerItem className="mt-6">
            <Button
              className="w-full sm:w-auto sm:min-w-[220px]"
              disabled={selected === null || !hasWallet || busy}
              isLoading={busy}
              icon={<Vote size={16} />}
              onClick={() => setConfirmOpen(true)}
            >
              {stage === "signing" ? "Confirm in your wallet…" : stage === "recording" ? "Recording on blockchain…" : "Review and cast vote"}
            </Button>
            <p className="mt-3 flex items-start gap-2 text-xs text-zinc-500">
              <Lock size={13} className="mt-0.5 shrink-0" aria-hidden />
              Your vote is sent straight to the blockchain from your verified account. ChainVote's servers never see or store your choice.
            </p>
          </StaggerItem>
        </>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Confirm your vote"
        confirmLabel="Cast my vote"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void submitVote()}
        description={
          <div className="space-y-3">
            {selectedCandidate && (
              <div className="flex items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.08] p-3">
                <CandidateAvatar name={selectedCandidate.name} ipfsHash={selectedCandidate.ipfsPhotoHash} size={44} />
                <div>
                  <p className="font-semibold text-zinc-50">{selectedCandidate.name}</p>
                  {selectedCandidate.party && <p className="text-xs text-zinc-400">{selectedCandidate.party}</p>}
                </div>
              </div>
            )}
            <p>A vote <strong>cannot be changed or withdrawn</strong> once it is recorded. You will be asked to approve it in your wallet.</p>
          </div>
        }
      />

      <AnimatePresence>
        {busy && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-md rounded-xl border border-emerald-500/30 bg-zinc-900/95 p-4 text-sm text-zinc-200 shadow-2xl backdrop-blur-xl" role="status">
            {stage === "signing" ? "Waiting for your approval in the wallet window…" : "Your vote was sent. Waiting for the blockchain to confirm it…"}
          </motion.div>
        )}
      </AnimatePresence>
    </PageEnter>
  );
}

function CandidateOption({ candidate, selected, disabled, onSelect }: { candidate: BallotCandidate; selected: boolean; disabled: boolean; onSelect: () => void }) {
  return (
    <motion.button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.99 }}
      className={cn(
        "glass flex w-full items-start gap-4 rounded-2xl p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        selected ? "border-emerald-400/70 bg-emerald-500/10 shadow-glow" : "hover:border-white/25"
      )}
    >
      <CandidateAvatar name={candidate.name} ipfsHash={candidate.ipfsPhotoHash} size={52} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-zinc-50">{candidate.name}</p>
        {candidate.party && <p className="text-xs text-emerald-300">{candidate.party}</p>}
        {candidate.bio && <p className="mt-1.5 line-clamp-3 text-sm text-zinc-400">{candidate.bio}</p>}
      </div>
      <span className={cn("mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors", selected ? "border-emerald-400 bg-emerald-500 text-zinc-950" : "border-white/20")} aria-hidden>
        {selected && <Check size={14} strokeWidth={3} />}
      </span>
    </motion.button>
  );
}
