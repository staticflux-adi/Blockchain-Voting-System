"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink } from "lucide-react";
import { explorerAddressUrl, explorerTxUrl, ipfsToHttp, shortAddress, cn } from "@/lib/utils";

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard can be unavailable on insecure origins; nothing sensible to do */
    }
  };
  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={copied ? "Copied" : label}
      className="rounded p-1 text-zinc-500 hover:bg-white/[0.07] hover:text-zinc-300"
    >
      {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
    </button>
  );
}

/** Address shown shortened, with copy button and an explorer link when one is configured. */
export function AddressLink({ address, full = false, className }: { address: string; full?: boolean; className?: string }) {
  const url = explorerAddressUrl(address);
  const text = full ? address : shortAddress(address);
  return (
    <span className={cn("inline-flex items-center gap-1 font-mono text-xs", className)}>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline" title={address}>
          {text}
        </a>
      ) : (
        <span title={address}>{text}</span>
      )}
      <CopyButton value={address} label="Copy address" />
    </span>
  );
}

export function TxLink({ hash }: { hash: string }) {
  const url = explorerTxUrl(hash);
  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs">
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-emerald-400 hover:underline" title={hash}>
          {shortAddress(hash, 8, 6)} <ExternalLink size={12} aria-hidden />
        </a>
      ) : (
        <span title={hash}>{shortAddress(hash, 8, 6)}</span>
      )}
      <CopyButton value={hash} label="Copy transaction hash" />
    </span>
  );
}

/** Candidate photo from IPFS, falling back to initials when there is no photo or it fails to load. */
export function CandidateAvatar({ name, ipfsHash, size = 44 }: { name: string; ipfsHash?: string | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  const src = ipfsToHttp(ipfsHash);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  if (src && !failed) {
    return (
      // Plain <img>: IPFS gateways are arbitrary hosts, so next/image remote patterns would need configuring.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={`${name} portrait`}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailed(true)}
        className="shrink-0 rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-500/15 font-semibold text-emerald-300"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials || "?"}
    </span>
  );
}
