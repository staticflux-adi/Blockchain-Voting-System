"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Pencil, UserPlus } from "lucide-react";
import { Button, Card, CardHeader, Field, Input, ProgressBar, Textarea } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { CandidateAvatar } from "@/components/ui/chain";
import { EmptyState } from "@/components/ui/states";
import { adminApi } from "@/lib/services";
import { addCandidateOnChain } from "@/lib/admin-contract";
import { validatePhoto } from "@/lib/election-schema";
import { getErrorMessage } from "@/lib/utils";
import type { ElectionOverview, OverviewCandidate } from "@/types";

interface Props {
  overview: ElectionOverview;
  onChanged: () => void;
}

export function CandidateManager({ overview, onChanged }: Props) {
  const { election, candidates, stats } = overview;
  const canAdd = stats.chainState ? stats.chainState === "CREATED" : election.status === "DRAFT";
  const canEdit = election.status !== "ENDED" && election.status !== "CANCELLED";
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<OverviewCandidate | null>(null);

  return (
    <Card>
      <CardHeader
        title="Candidates"
        description={canAdd ? "Candidates can be added until the election starts." : "Candidates are locked once the election has started."}
        action={canAdd && <Button size="sm" icon={<UserPlus size={14} />} onClick={() => setAddOpen(true)}>Add candidate</Button>}
      />
      {candidates.length === 0 ? (
        <EmptyState title="No candidates" description="Add at least two candidates so voters have a choice." />
      ) : (
        <ul className="divide-y divide-white/[0.07]">
          {candidates.map((c) => (
            <li key={c.onChainId} className="flex items-center gap-4 px-5 py-4">
              <CandidateAvatar name={c.name} ipfsHash={c.ipfsPhotoHash} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-zinc-50">{c.name}</p>
                <p className="truncate text-xs text-zinc-400">{c.party || "No party listed"}</p>
                {c.voteCount !== null && c.percent !== null && (
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex-1"><ProgressBar value={c.percent} label={`${c.name} share of votes`} /></div>
                    <span className="w-24 shrink-0 text-right text-xs text-zinc-300">{c.voteCount} votes · {c.percent}%</span>
                  </div>
                )}
              </div>
              {canEdit && c.profileId && (
                <Button variant="ghost" size="sm" icon={<Pencil size={14} />} onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}>Edit</Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <AddCandidateModal open={addOpen} overview={overview} onClose={() => setAddOpen(false)} onDone={onChanged} />
      {editing && <EditCandidateModal candidate={editing} onClose={() => setEditing(null)} onDone={onChanged} />}
    </Card>
  );
}

function AddCandidateModal({ open, overview, onClose, onDone }: { open: boolean; overview: ElectionOverview; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState("");
  const [party, setParty] = useState("");
  const [bio, setBio] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const nameError = name.trim().length < 2 ? "Name must be at least 2 characters" : "";
  const photoError = validatePhoto(photo) ?? "";

  const reset = () => { setName(""); setParty(""); setBio(""); setPhoto(null); };

  const submit = async () => {
    if (nameError || photoError) return;
    const { election } = overview;
    let ipfsHash: string | undefined;
    try {
      if (photo) {
        setBusy("Uploading photo…");
        ipfsHash = (await adminApi.uploadCandidatePhoto(photo)).ipfsHash;
      }
      setBusy("Confirm the transaction in MetaMask…");
      const chain = await addCandidateOnChain(election.contractAddress, name.trim(), ipfsHash ?? "");
      setBusy("Saving profile…");
      await adminApi.registerCandidate({ electionId: election.id, onChainId: chain.onChainId, name: name.trim(), party: party.trim() || undefined, bio: bio.trim() || undefined, ipfsPhotoHash: ipfsHash });
      toast.success(`${name.trim()} added`);
      reset();
      onDone();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
      // The candidate may already be on-chain even if saving the profile failed; refreshing shows the true state.
      onDone();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      open={open}
      title="Add candidate"
      description="Sent as an on-chain transaction, so the name cannot be changed afterwards."
      onClose={onClose}
      locked={Boolean(busy)}
      footer={<><Button variant="secondary" onClick={onClose} disabled={Boolean(busy)}>Cancel</Button><Button onClick={submit} isLoading={Boolean(busy)} disabled={Boolean(nameError || photoError)}>{busy ?? "Add candidate"}</Button></>}
    >
      <div className="space-y-4">
        <Field label="Name" htmlFor="new-name" required error={name ? nameError : ""}><Input id="new-name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Party / affiliation" htmlFor="new-party"><Input id="new-party" value={party} maxLength={100} onChange={(e) => setParty(e.target.value)} /></Field>
        <Field label="Details" htmlFor="new-bio"><Textarea id="new-bio" value={bio} maxLength={1000} onChange={(e) => setBio(e.target.value)} /></Field>
        <Field label="Photo" htmlFor="new-photo" error={photoError} hint="JPEG, PNG or WEBP, up to 5MB.">
          <input id="new-photo" type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </Field>
      </div>
    </Modal>
  );
}

function EditCandidateModal({ candidate, onClose, onDone }: { candidate: OverviewCandidate; onClose: () => void; onDone: () => void }) {
  const [party, setParty] = useState(candidate.party ?? "");
  const [bio, setBio] = useState(candidate.bio ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const photoError = validatePhoto(photo) ?? "";

  const save = async () => {
    if (!candidate.profileId || photoError) return;
    setSaving(true);
    try {
      const body: { party: string | null; bio: string | null; ipfsPhotoHash?: string } = { party: party.trim() || null, bio: bio.trim() || null };
      if (photo) body.ipfsPhotoHash = (await adminApi.uploadCandidatePhoto(photo)).ipfsHash;
      await adminApi.updateCandidate(candidate.profileId, body);
      toast.success("Candidate updated");
      onDone();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={`Edit ${candidate.name}`}
      description="The name is stored on-chain and cannot be changed. You can update the profile shown to voters."
      onClose={onClose}
      locked={saving}
      footer={<><Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button><Button onClick={save} isLoading={saving} disabled={Boolean(photoError)}>Save</Button></>}
    >
      <div className="space-y-4">
        <Field label="Party / affiliation" htmlFor="ed-party"><Input id="ed-party" value={party} maxLength={100} onChange={(e) => setParty(e.target.value)} /></Field>
        <Field label="Details" htmlFor="ed-bio"><Textarea id="ed-bio" value={bio} maxLength={1000} onChange={(e) => setBio(e.target.value)} /></Field>
        <Field label="Replace photo" htmlFor="ed-photo" error={photoError} hint="Leave empty to keep the current photo.">
          <input id="ed-photo" type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </Field>
      </div>
    </Modal>
  );
}
