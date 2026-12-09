"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { UserPlus } from "lucide-react";
import { Badge, Button, Card, CardHeader, Field, Textarea } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, ErrorState, SkeletonRows } from "@/components/ui/states";
import { Pagination, Table, Td, Th } from "@/components/ui/data";
import { AddressLink } from "@/components/ui/chain";
import { TxStatusBadge } from "@/components/ui/primitives";
import { useApi } from "@/hooks/useApi";
import { adminApi } from "@/lib/services";
import { registerVotersOnChain } from "@/lib/admin-contract";
import { parseWalletList } from "@/lib/election-schema";
import { formatDateTime, getErrorMessage } from "@/lib/utils";
import type { ElectionOverview } from "@/types";

const BATCH = 50;

export function VotersPanel({ overview, onChanged }: { overview: ElectionOverview; onChanged: () => void }) {
  const { election, stats } = overview;
  const [page, setPage] = useState(1);
  const [addOpen, setAddOpen] = useState(false);
  const canAdd = stats.chainState ? stats.chainState === "CREATED" : election.status === "DRAFT";

  const { data, error, isLoading, reload } = useApi(() => adminApi.voters(election.id, { page, limit: 10 }), [election.id, page]);

  return (
    <Card>
      <CardHeader
        title="Registered voters"
        description={canAdd ? "Voters can be added until the election starts." : "Voter registration is closed."}
        action={canAdd && <Button size="sm" icon={<UserPlus size={14} />} onClick={() => setAddOpen(true)}>Add voters</Button>}
      />
      {error ? <ErrorState message={error} onRetry={reload} /> : isLoading ? <SkeletonRows /> : data && data.items.length > 0 ? (
        <>
          <Table>
            <thead><tr><Th>Wallet</Th><Th>Registered</Th><Th>Voted</Th></tr></thead>
            <tbody>
              {data.items.map((v) => (
                <tr key={v.id}>
                  <Td><AddressLink address={v.walletAddress} full /></Td>
                  <Td className="whitespace-nowrap text-xs">{formatDateTime(v.registeredAt)}</Td>
                  <Td>{v.voteStatus ? <TxStatusBadge status={v.voteStatus} /> : <Badge>Not yet</Badge>}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination pagination={data.pagination} onPageChange={setPage} />
        </>
      ) : (
        <EmptyState title="No voters registered" description="Nobody can vote until eligible wallets are registered." />
      )}
      <AddVotersModal open={addOpen} overview={overview} onClose={() => setAddOpen(false)} onDone={() => { onChanged(); void reload(); }} />
    </Card>
  );
}

function AddVotersModal({ open, overview, onClose, onDone }: { open: boolean; overview: ElectionOverview; onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const parsed = useMemo(() => parseWalletList(text), [text]);
  const error = parsed.invalid.length ? `${parsed.invalid.length} invalid address${parsed.invalid.length > 1 ? "es" : ""}: ${parsed.invalid.slice(0, 3).join(", ")}` : "";

  const submit = async () => {
    if (!parsed.valid.length || error) return;
    const { election } = overview;
    try {
      const total = Math.ceil(parsed.valid.length / BATCH);
      for (let i = 0; i < parsed.valid.length; i += BATCH) {
        const batch = parsed.valid.slice(i, i + BATCH);
        setBusy(`Batch ${i / BATCH + 1} of ${total}: confirm in MetaMask…`);
        const tx = await registerVotersOnChain(election.contractAddress, batch);
        await adminApi.recordTransaction(election.id, { txHash: tx.txHash, txType: "REGISTER" });
        await adminApi.bulkRegisterVoters(election.id, batch);
      }
      toast.success(`${parsed.valid.length} voter${parsed.valid.length > 1 ? "s" : ""} registered`);
      setText("");
      onDone();
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err));
      onDone(); // earlier batches may already be registered
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      open={open}
      title="Add voters"
      description="Registers wallets on-chain. Wallets that are already registered make the transaction fail, so add only new ones."
      onClose={onClose}
      locked={Boolean(busy)}
      footer={<><Button variant="secondary" onClick={onClose} disabled={Boolean(busy)}>Cancel</Button><Button onClick={submit} isLoading={Boolean(busy)} disabled={!parsed.valid.length || Boolean(error)}>{busy ?? `Register ${parsed.valid.length || ""} voter${parsed.valid.length === 1 ? "" : "s"}`}</Button></>}
    >
      <Field label="Wallet addresses" htmlFor="add-voters" error={error} hint="One per line or comma-separated.">
        <Textarea id="add-voters" className="min-h-[160px] font-mono text-xs" value={text} error={error} onChange={(e) => setText(e.target.value)} />
      </Field>
      <p className="mt-2 text-xs text-zinc-400">{parsed.valid.length} valid{parsed.duplicates ? ` · ${parsed.duplicates} duplicates ignored` : ""}</p>
    </Modal>
  );
}
