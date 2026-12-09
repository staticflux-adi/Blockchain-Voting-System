"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Download, Pause, Pencil, Play, RefreshCw, Square } from "lucide-react";
import { Button, Card, CardHeader, Field, Input, Textarea } from "@/components/ui/primitives";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { InlineAlert } from "@/components/ui/states";
import { useApi } from "@/hooks/useApi";
import { useAuth } from "@/context/AuthContext";
import { adminApi } from "@/lib/services";
import { endElectionOnChain, readElectionState, setPausedOnChain, startElectionOnChain } from "@/lib/admin-contract";
import { getErrorMessage } from "@/lib/utils";
import type { ElectionOverview } from "@/types";

type Action = "start" | "end" | "pause" | "resume" | "sync";

interface Props {
  overview: ElectionOverview;
  onChanged: () => void;
}

export function ElectionControls({ overview, onChanged }: Props) {
  const { election } = overview;
  const { address } = useAuth();
  const [confirming, setConfirming] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const chain = useApi(() => readElectionState(election.contractAddress), [election.contractAddress, election.status]);
  const onChain = chain.data;

  const isOwner = Boolean(onChain && address && onChain.owner.toLowerCase() === address.toLowerCase());
  const endTimePassed = onChain ? Date.now() / 1000 >= onChain.endTime : false;

  // The chain is authoritative. If a previous action reached the chain but the database update failed, offer a re-sync.
  const dbBehindChain =
    onChain &&
    ((onChain.state === "ACTIVE" && election.status === "DRAFT") || (onChain.state === "ENDED" && election.status !== "ENDED"));

  const run = async (action: Action) => {
    if (!onChain) return;
    setBusy(true);
    try {
      if (action === "start") {
        await startElectionOnChain(election.contractAddress);
        await adminApi.activateElection(election.id);
        toast.success("Election started. Voting opens at the scheduled start time.");
      } else if (action === "end") {
        const tx = await endElectionOnChain(election.contractAddress);
        await adminApi.endElection(election.id);
        await adminApi.recordTransaction(election.id, { txHash: tx.txHash, txType: "END_ELECTION" });
        toast.success("Election ended. Results are now public.");
      } else if (action === "pause" || action === "resume") {
        const tx = await setPausedOnChain(election.contractAddress, action === "pause");
        await adminApi.recordEvent(election.id, { action: action === "pause" ? "ELECTION_PAUSED" : "ELECTION_RESUMED", txHash: tx.txHash });
        toast.success(action === "pause" ? "Voting paused." : "Voting resumed.");
      } else if (action === "sync") {
        if (onChain.state === "ACTIVE") await adminApi.activateElection(election.id);
        if (onChain.state === "ENDED") await adminApi.endElection(election.id);
        toast.success("Status synced with the blockchain.");
      }
      setConfirming(null);
      onChanged();
      void chain.reload();
    } catch (err) {
      toast.error(getErrorMessage(err));
      // The chain step may have succeeded even though the database step failed, so refresh both views.
      onChanged();
      void chain.reload();
    } finally {
      setBusy(false);
    }
  };

  const exportResults = async () => {
    setExporting(true);
    try {
      const blob = await adminApi.exportResults(election.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${election.title.replace(/[^a-z0-9]+/gi, "_")}_results.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not export results"));
    } finally {
      setExporting(false);
    }
  };

  const confirmCopy: Record<Action, { title: string; body: string; label: string; tone: "primary" | "danger" }> = {
    start: { title: "Start the election?", body: "After this, candidates and voters can no longer be added. Voters can vote from the scheduled start time until the end time.", label: "Start election", tone: "primary" },
    end: { title: "End the election?", body: "This finalises the result on-chain and publishes it to voters. It cannot be undone.", label: "End election", tone: "danger" },
    pause: { title: "Pause voting?", body: "Emergency stop: nobody can vote until you resume. Votes already cast are kept.", label: "Pause voting", tone: "danger" },
    resume: { title: "Resume voting?", body: "Voters will be able to cast votes again.", label: "Resume voting", tone: "primary" },
    sync: { title: "Sync status?", body: "The blockchain is ahead of the database. This updates the database to match.", label: "Sync", tone: "primary" },
  };

  return (
    <Card>
      <CardHeader title="Controls" description="These actions are signed by your wallet and recorded on-chain." />
      <div className="space-y-4 p-5">
        {chain.error && <InlineAlert tone="red">Could not read the contract: {chain.error}</InlineAlert>}
        {onChain && !isOwner && (
          <InlineAlert>
            Only the wallet that created this election can run on-chain actions. Switch MetaMask to <span className="font-mono">{onChain.owner.slice(0, 6)}…{onChain.owner.slice(-4)}</span>.
          </InlineAlert>
        )}
        {dbBehindChain && (
          <InlineAlert tone="blue">
            The contract is {onChain?.state.toLowerCase()} but the database still shows {election.status.toLowerCase()}.
            <Button size="sm" variant="secondary" className="ml-3" icon={<RefreshCw size={14} />} onClick={() => setConfirming("sync")}>Sync</Button>
          </InlineAlert>
        )}

        <div className="flex flex-wrap gap-2">
          {onChain?.state === "CREATED" && (
            <Button icon={<Play size={16} />} disabled={!isOwner || overview.candidates.length < 2} onClick={() => setConfirming("start")}>Start election</Button>
          )}
          {onChain?.state === "ACTIVE" && (
            <>
              <Button variant="danger" icon={<Square size={16} />} disabled={!isOwner || !endTimePassed} onClick={() => setConfirming("end")}>End election</Button>
              {onChain.paused ? (
                <Button variant="secondary" icon={<Play size={16} />} disabled={!isOwner} onClick={() => setConfirming("resume")}>Resume voting</Button>
              ) : (
                <Button variant="secondary" icon={<Pause size={16} />} disabled={!isOwner} onClick={() => setConfirming("pause")}>Pause voting</Button>
              )}
            </>
          )}
          {election.status !== "ENDED" && election.status !== "CANCELLED" && (
            <Button variant="secondary" icon={<Pencil size={16} />} onClick={() => setEditOpen(true)}>Edit details</Button>
          )}
          <Button variant="secondary" icon={<Download size={16} />} isLoading={exporting} onClick={exportResults}>Export results (CSV)</Button>
        </div>

        {onChain?.state === "CREATED" && overview.candidates.length < 2 && <p className="text-xs text-zinc-400">Add at least two candidates before starting.</p>}
        {onChain?.state === "ACTIVE" && !endTimePassed && <p className="text-xs text-zinc-400">The election can be ended once its end time has passed.</p>}
        {onChain?.paused && <p className="text-xs font-medium text-amber-300">Voting is currently paused.</p>}
      </div>

      {confirming && (
        <ConfirmDialog
          open
          title={confirmCopy[confirming].title}
          description={confirmCopy[confirming].body}
          confirmLabel={confirmCopy[confirming].label}
          tone={confirmCopy[confirming].tone}
          isLoading={busy}
          onConfirm={() => run(confirming)}
          onCancel={() => setConfirming(null)}
        />
      )}
      <EditElectionModal open={editOpen} overview={overview} onClose={() => setEditOpen(false)} onSaved={onChanged} />
    </Card>
  );
}

function EditElectionModal({ open, overview, onClose, onSaved }: { open: boolean; overview: ElectionOverview; onClose: () => void; onSaved: () => void }) {
  const { election } = overview;
  const [title, setTitle] = useState(election.title);
  const [description, setDescription] = useState(election.description);
  const [saving, setSaving] = useState(false);
  const titleError = title.trim().length < 3 ? "Title must be at least 3 characters" : "";
  const descError = description.trim().length < 10 ? "Description must be at least 10 characters" : "";

  const save = async () => {
    if (titleError || descError) return;
    setSaving(true);
    try {
      await adminApi.updateElection(election.id, { title: title.trim(), description: description.trim() });
      toast.success("Details updated");
      onSaved();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Edit election details"
      description="Updates what the app displays. The title stored on the blockchain and the voting times cannot be changed."
      onClose={onClose}
      locked={saving}
      footer={<><Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button onClick={save} isLoading={saving} disabled={Boolean(titleError || descError)}>Save</Button></>}
    >
      <div className="space-y-4">
        <Field label="Title" htmlFor="edit-title" error={titleError}><Input id="edit-title" value={title} maxLength={150} error={titleError} onChange={(e) => setTitle(e.target.value)} /></Field>
        <Field label="Description" htmlFor="edit-desc" error={descError}><Textarea id="edit-desc" value={description} maxLength={2000} error={descError} onChange={(e) => setDescription(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
