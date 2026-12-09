import { z } from "zod";
import { isAddress } from "ethers";

export const MIN_CANDIDATES = 2;
export const MAX_CANDIDATES = 20;
export const MIN_DURATION_MINUTES = 15;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const CATEGORIES = ["General", "Student council", "Corporate", "Community", "Organization", "Other"] as const;
export const MAX_RULES_LENGTH = 2000;

/** Extra, off-chain presentation settings (kept in the audit log, see backend electionSettings.service.js). */
export interface SettingsValues {
  category: string;
  rules: string;
}

export interface DetailsValues {
  title: string;
  description: string;
  startTime: string; // <input type="datetime-local"> value, local time
  endTime: string;
}

export interface CandidateDraft {
  key: string; // stable React key
  name: string;
  party: string;
  bio: string;
  photo: File | null;
}

export type FieldErrors = Record<string, string>;

const detailsSchema = z
  .object({
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(150, "Title must be 150 characters or fewer"),
    description: z.string().trim().min(10, "Description must be at least 10 characters").max(2000, "Description must be 2000 characters or fewer"),
    startTime: z.string().min(1, "Choose a start date and time"),
    endTime: z.string().min(1, "Choose an end date and time"),
  })
  .superRefine((value, ctx) => {
    if (!value.startTime || !value.endTime) return;
    const start = new Date(value.startTime).getTime();
    const end = new Date(value.endTime).getTime();
    const issue = (path: "startTime" | "endTime", message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });

    if (Number.isNaN(start)) return issue("startTime", "Invalid start date");
    if (Number.isNaN(end)) return issue("endTime", "Invalid end date");
    if (start < Date.now() - 60_000) issue("startTime", "Start time cannot be in the past");
    if (end <= start) issue("endTime", "End time must be after the start time");
    else if (end - start < MIN_DURATION_MINUTES * 60_000) issue("endTime", `The election must run for at least ${MIN_DURATION_MINUTES} minutes`);
    // The contract rejects an end time that is not in the future when the transaction is mined.
    if (end <= Date.now() + 5 * 60_000) issue("endTime", "End time must be at least 5 minutes from now");
  });

export function validateDetails(values: DetailsValues): FieldErrors {
  const result = detailsSchema.safeParse(values);
  if (result.success) return {};
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

const candidateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name must be 100 characters or fewer"),
  party: z.string().trim().max(100, "Keep this under 100 characters"),
  bio: z.string().trim().max(1000, "Keep the details under 1000 characters"),
});

export function validatePhoto(file: File | null): string | null {
  if (!file) return null;
  if (!PHOTO_TYPES.includes(file.type)) return "Use a JPEG, PNG or WEBP image";
  if (file.size > PHOTO_MAX_BYTES) return "Image must be 5MB or smaller";
  return null;
}

export interface CandidateValidation {
  /** keyed by candidate key -> field -> message */
  byCandidate: Record<string, FieldErrors>;
  listError: string | null;
}

export function validateCandidates(candidates: CandidateDraft[]): CandidateValidation {
  const byCandidate: Record<string, FieldErrors> = {};
  const seen = new Map<string, string>(); // lowercase name -> first key

  for (const c of candidates) {
    const errors: FieldErrors = {};
    const parsed = candidateSchema.safeParse(c);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0]);
        if (!errors[field]) errors[field] = issue.message;
      }
    }
    const photoError = validatePhoto(c.photo);
    if (photoError) errors.photo = photoError;

    const normalised = c.name.trim().toLowerCase();
    if (normalised) {
      if (seen.has(normalised)) errors.name = errors.name ?? "Two candidates cannot have the same name";
      else seen.set(normalised, c.key);
    }
    if (Object.keys(errors).length) byCandidate[c.key] = errors;
  }

  let listError: string | null = null;
  if (candidates.length < MIN_CANDIDATES) listError = `Add at least ${MIN_CANDIDATES} candidates`;
  else if (candidates.length > MAX_CANDIDATES) listError = `At most ${MAX_CANDIDATES} candidates are supported`;
  return { byCandidate, listError };
}

export interface ParsedWallets {
  valid: string[]; // de-duplicated, lowercase
  invalid: string[];
  duplicates: number;
}

/** Accepts addresses separated by newlines, commas, semicolons or spaces (e.g. pasted from a CSV). */
export function parseWalletList(raw: string): ParsedWallets {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const valid: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  let duplicates = 0;

  for (const token of tokens) {
    if (!isAddress(token)) {
      invalid.push(token);
      continue;
    }
    const lower = token.toLowerCase();
    if (seen.has(lower)) duplicates += 1;
    else {
      seen.add(lower);
      valid.push(lower);
    }
  }
  return { valid, invalid, duplicates };
}
