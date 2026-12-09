"use client";

import { useEffect, useMemo } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button, Field, Input, Textarea } from "@/components/ui/primitives";
import type { CandidateDraft, FieldErrors } from "@/lib/election-schema";
import { MAX_CANDIDATES } from "@/lib/election-schema";

export function newCandidate(): CandidateDraft {
  return { key: crypto.randomUUID(), name: "", party: "", bio: "", photo: null };
}

function PhotoPreview({ file }: { file: File }) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="Selected candidate portrait" className="h-16 w-16 rounded-full object-cover" />;
}

interface Props {
  candidates: CandidateDraft[];
  errors: Record<string, FieldErrors>;
  listError: string | null;
  disabled?: boolean;
  onChange: (next: CandidateDraft[]) => void;
}

export function CandidateEditor({ candidates, errors, listError, disabled, onChange }: Props) {
  const update = (key: string, patch: Partial<CandidateDraft>) => onChange(candidates.map((c) => (c.key === key ? { ...c, ...patch } : c)));

  return (
    <div className="space-y-4">
      {candidates.map((c, index) => {
        const e = errors[c.key] ?? {};
        const id = `candidate-${c.key}`;
        return (
          <fieldset key={c.key} disabled={disabled} className="rounded-xl border border-white/10 bg-zinc-900 p-4">
            <legend className="px-1 text-sm font-semibold text-zinc-200">Candidate {index + 1}</legend>
            <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
              <div className="flex flex-col items-center gap-2">
                {c.photo ? (
                  <PhotoPreview file={c.photo} />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/[0.06] text-zinc-500" aria-hidden>
                    <ImagePlus size={20} />
                  </span>
                )}
                <label htmlFor={`${id}-photo`} className="cursor-pointer text-xs font-medium text-emerald-400 hover:underline">
                  {c.photo ? "Change photo" : "Add photo"}
                </label>
                <input
                  id={`${id}-photo`}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(ev) => update(c.key, { photo: ev.target.files?.[0] ?? null })}
                />
                {e.photo && <p role="alert" className="max-w-[9rem] text-center text-xs text-red-400">{e.photo}</p>}
              </div>

              <div className="space-y-3">
                <Field label="Name" htmlFor={`${id}-name`} error={e.name} required hint="Stored on-chain, so it cannot be changed later.">
                  <Input id={`${id}-name`} value={c.name} maxLength={100} error={e.name} onChange={(ev) => update(c.key, { name: ev.target.value })} />
                </Field>
                <Field label="Party / affiliation" htmlFor={`${id}-party`} error={e.party}>
                  <Input id={`${id}-party`} value={c.party} maxLength={100} error={e.party} onChange={(ev) => update(c.key, { party: ev.target.value })} />
                </Field>
                <Field label="Details" htmlFor={`${id}-bio`} error={e.bio} hint="Short bio or manifesto shown to voters.">
                  <Textarea id={`${id}-bio`} value={c.bio} maxLength={1000} error={e.bio} onChange={(ev) => update(c.key, { bio: ev.target.value })} />
                </Field>
              </div>
            </div>
            {candidates.length > 1 && (
              <div className="mt-3 flex justify-end">
                <Button variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => onChange(candidates.filter((x) => x.key !== c.key))}>
                  Remove
                </Button>
              </div>
            )}
          </fieldset>
        );
      })}

      {listError && <p role="alert" className="text-sm text-red-400">{listError}</p>}
      <Button variant="secondary" disabled={disabled || candidates.length >= MAX_CANDIDATES} onClick={() => onChange([...candidates, newCandidate()])}>
        Add another candidate
      </Button>
    </div>
  );
}
