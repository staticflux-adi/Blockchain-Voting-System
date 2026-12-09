import { z } from "zod";

/** Mirrors the backend rules (auth.routes.js). The server stays the authority; this just gives instant feedback. */
const email = z.string().trim().min(1, "Enter your email").email("Enter a valid email address").max(254);

export const passwordRule = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use 72 characters or fewer")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/\d/, "Include at least one number");

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password") });

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name").max(80, "Keep your name under 80 characters"),
    email,
    password: passwordRule,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, "Enter your current password"), newPassword: passwordRule, confirm: z.string() })
  .refine((v) => v.newPassword === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export const profileSchema = z.object({ name: z.string().trim().min(2, "Enter your full name").max(80, "Keep your name under 80 characters") });

export type FieldErrors = Record<string, string>;

/** Flattens a zod failure into { field: firstMessage }. Returns null when the input is valid. */
export function fieldErrors(result: z.SafeParseReturnType<unknown, unknown>): FieldErrors | null {
  if (result.success) return null;
  const out: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/** Only follow same-site relative paths after sign-in, so a crafted ?next= cannot send people elsewhere. */
export function safeNextPath(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return fallback;
  return raw;
}
