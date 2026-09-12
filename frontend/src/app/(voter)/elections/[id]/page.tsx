"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import api from "@/lib/api";
import { castVote, checkHasVoted } from "@/lib/contract";
import { useWallet } from "@/hooks/useWallet";

interface Candidate {
  id: number;
  name: string;
  ipfsHash: string;
  voteCount: number;
}

interface ElectionDetail {
  id: string;
  title: string;
  description: string;
  contractAddress: string;
  status: string;
  onChain: { state: string; candidates: Candidate[]; totalVotesCast: number } | null;
}

export default function VotingPage() {
  const { id } = useParams<{ id: string }>();
  const { address, isAuthenticated, connectAndAuthenticate } = useWallet();

  const [election, setElection] = useState<ElectionDetail | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<number | null>(null);
  const [isVoting, setIsVoting] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await api.get(`/elections/${id}`);
      setElection(data.data);

      if (address && data.data.contractAddress) {
        const voted = await checkHasVoted(data.data.contractAddress, address);
        setHasVoted(voted);
      }
    })();
  }, [id, address]);

  const handleVote = async () => {
    if (!isAuthenticated) {
      await connectAndAuthenticate();
      return;
    }
    if (selectedCandidate === null || !election) return;

    setIsVoting(true);
    try {
      // 1) Direct, trustless on-chain transaction signed by the voter's own wallet
      const { txHash } = await castVote(election.contractAddress, selectedCandidate);
      setTxHash(txHash);

      // 2) Best-effort notify backend for instant UI history (no candidate choice sent)
      await api.post("/votes/record", { electionId: election.id, txHash });

      toast.success("Vote submitted! Waiting for confirmation...");
      setHasVoted(true);
    } catch (err: any) {
      toast.error(err?.reason || err?.message || "Vote failed. Please try again.");
    } finally {
      setIsVoting(false);
    }
  };

  if (!election) return <PageSkeleton />;

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-bold text-slate-900">{election.title}</h1>
      <p className="mt-2 text-slate-500">{election.description}</p>

      {hasVoted ? (
        <div className="mt-8 rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <p className="font-medium text-emerald-700">✅ Your vote has been recorded on-chain.</p>
          {txHash && (
            <a
              href={`https://sepolia.etherscan.io/tx/${txHash}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-sm text-emerald-600 underline"
            >
              View transaction on Etherscan →
            </a>
          )}
        </div>
      ) : (
        <div className="mt-8 space-y-3">
          {election.onChain?.candidates.map((candidate) => (
            <button
              key={candidate.id}
              onClick={() => setSelectedCandidate(candidate.id)}
              className={`w-full rounded-xl border p-4 text-left transition-colors ${
                selectedCandidate === candidate.id
                  ? "border-indigo-500 bg-indigo-50"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <span className="font-medium text-slate-900">{candidate.name}</span>
            </button>
          ))}

          <button
            onClick={handleVote}
            disabled={selectedCandidate === null || isVoting}
            className="mt-4 w-full rounded-xl bg-indigo-600 py-3 font-medium text-white
                       transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isVoting ? "Confirm in MetaMask..." : "Cast Your Vote"}
          </button>
          <p className="text-center text-xs text-slate-400">
            Your vote is submitted directly to the blockchain from your wallet — ChainVote's
            servers never see or store your choice.
          </p>
        </div>
      )}
    </div>
  );
}

function PageSkeleton() {
  return <div className="mx-auto max-w-3xl animate-pulse px-6 py-10 text-slate-400">Loading election…</div>;
}
