import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function shortAddress(address: string | null | undefined, lead = 6, tail = 4): string {
  if (!address) return "—";
  return address.length <= lead + tail + 3 ? address : `${address.slice(0, lead)}…${address.slice(-tail)}`;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" });
}

/** "in 2d 4h", "in 35m", "3h ago" … relative to now. */
export function formatRelative(value: string | Date, now: Date = new Date()): string {
  const diffMs = new Date(value).getTime() - now.getTime();
  const abs = Math.abs(diffMs);
  const mins = Math.round(abs / 60000);
  let text: string;
  if (mins < 1) text = "less than a minute";
  else if (mins < 60) text = `${mins}m`;
  else if (mins < 60 * 24) text = `${Math.floor(mins / 60)}h ${mins % 60}m`;
  else text = `${Math.floor(mins / 1440)}d ${Math.floor((mins % 1440) / 60)}h`;
  if (mins < 1) return diffMs >= 0 ? "in less than a minute" : "just now";
  return diffMs >= 0 ? `in ${text}` : `${text} ago`;
}

const EXPLORER = (process.env.NEXT_PUBLIC_EXPLORER_URL || "").replace(/\/$/, "");
export const hasExplorer = EXPLORER.length > 0;
export const explorerTxUrl = (hash: string) => (hasExplorer ? `${EXPLORER}/tx/${hash}` : null);
export const explorerAddressUrl = (address: string) => (hasExplorer ? `${EXPLORER}/address/${address}` : null);

const IPFS_GATEWAY = process.env.NEXT_PUBLIC_IPFS_GATEWAY || "https://ipfs.io/ipfs/";
/** ipfs://CID/path -> https://gateway/CID/path. Returns null for empty input. */
export function ipfsToHttp(uri: string | null | undefined): string | null {
  if (!uri) return null;
  if (uri.startsWith("ipfs://")) return `${IPFS_GATEWAY.replace(/\/?$/, "/")}${uri.slice("ipfs://".length)}`;
  return /^https?:\/\//.test(uri) ? uri : null;
}

/** Converts a <input type="datetime-local"> value (local time) to unix seconds. */
export function localInputToUnix(value: string): number {
  return Math.floor(new Date(value).getTime() / 1000);
}

/** Current local time formatted for <input type="datetime-local" min=…>. */
export function nowForDateTimeInput(offsetMinutes = 0): string {
  const d = new Date(Date.now() + offsetMinutes * 60000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

const CHAIN_ERROR_MESSAGES: Record<string, string> = {
  NotApprovedAdmin: "This wallet is not an approved admin on the ElectionFactory contract. Ask the platform owner to approve it (contracts/scripts/approve-admin.js).",
  OwnableUnauthorizedAccount: "Only the wallet that created this election can perform this action. Switch to that wallet in MetaMask.",
  WrongState: "The election is not in the right state for this action (for example, candidates and voters can only be added before it starts).",
  InvalidTimeWindow: "The start and end times are invalid. The end must be in the future and after the start.",
  ElectionNotYetEnded: "The election can only be ended after its end time has passed.",
  VotingNotOpen: "Voting is not open yet.",
  VotingClosed: "Voting is closed.",
  NotEligible: "This wallet is not eligible to vote, or has already voted.",
  EnforcedPause: "The election is paused.",
  ExpectedPause: "The election is not paused.",
  EmptyName: "Candidate name cannot be empty.",
  AlreadyRegistered: "That voter is already registered.",
  ZeroAddress: "The zero address is not valid here.",
};

interface ErrorLike {
  code?: string | number;
  reason?: string;
  shortMessage?: string;
  message?: string;
  revert?: { name?: string };
  info?: { error?: { message?: string } };
  response?: { data?: { message?: string; errors?: { field: string; message: string }[] } };
}

/** Turns axios, ethers and MetaMask errors into a message that is safe and useful to show a person. */
export function getErrorMessage(err: unknown, fallback = "Something went wrong. Please try again."): string {
  const e = (err ?? {}) as ErrorLike;

  // User dismissed the MetaMask prompt
  if (e.code === "ACTION_REJECTED" || e.code === 4001) return "You cancelled the request in your wallet.";

  // API error envelope
  const apiMessage = e.response?.data?.message;
  if (apiMessage) {
    const details = e.response?.data?.errors?.map((x) => x.message).join("; ");
    return details ? `${apiMessage}: ${details}` : apiMessage;
  }
  if (e.code === "ERR_NETWORK") return "Cannot reach the server. Check that the backend is running.";

  // Contract custom errors decoded by ethers (needs the error in the ABI)
  const name = e.revert?.name;
  if (name && CHAIN_ERROR_MESSAGES[name]) return CHAIN_ERROR_MESSAGES[name];
  if (e.code === "INSUFFICIENT_FUNDS") return "Not enough ETH in this wallet to pay for gas.";

  return e.reason || e.shortMessage || e.info?.error?.message || e.message || fallback;
}

/* ---------------- display helpers used by the dashboards ---------------- */

/** Stable, human-friendly voter number derived from the user id, e.g. "#48291". */
export function voterId(userId: string | null | undefined): string {
  if (!userId) return "#—";
  const n = parseInt(userId.replace(/-/g, "").slice(0, 8), 16);
  return Number.isNaN(n) ? "#—" : `#${String(n % 100000).padStart(5, "0")}`;
}

/** First name for greetings: the saved name, else the part of the email before the @, else "Voter". */
export function displayName(user: { name?: string | null; email?: string | null } | null | undefined): string {
  const raw = user?.name?.trim() || user?.email?.split("@")[0]?.replace(/[._-]+/g, " ").trim() || "";
  const first = raw.split(/\s+/)[0] ?? "";
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : "Voter";
}

export const pad2 = (n: number): string => String(n).padStart(2, "0");

/** Time left until `target`, split into parts. Everything is 0 and done=true once the time has passed. */
export function countdownParts(target: string | Date, now: Date = new Date()) {
  const totalSeconds = Math.max(0, Math.floor((new Date(target).getTime() - now.getTime()) / 1000));
  return {
    done: totalSeconds === 0,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

/** Small deterministic hash, used to give every election its own artwork. */
export function hashString(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

/** Who did something, for activity feeds: name, else email, else a short wallet, else "System". */
export function actorLabel(actor: { name?: string | null; email?: string | null; walletAddress?: string | null } | null | undefined): string {
  if (!actor) return "System";
  return actor.name?.trim() || actor.email || (actor.walletAddress ? shortAddress(actor.walletAddress) : "System");
}
