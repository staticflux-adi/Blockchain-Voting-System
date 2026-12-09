"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BadgeCheck, KeyRound, LogOut, ShieldCheck, Trash2, User } from "lucide-react";
import { PasswordInput, PasswordStrength } from "@/components/auth/PasswordInput";
import { VerifyIdentityCard } from "@/components/auth/VerifyIdentityCard";
import { RoleBadge } from "@/components/layout/AccountMenu";
import { PageHeader } from "@/components/layout/PageHeader";
import { CopyButton } from "@/components/ui/chain";
import { GlassCard } from "@/components/ui/glass";
import { ConfirmDialog } from "@/components/ui/Modal";
import { PageEnter, StaggerItem } from "@/components/ui/motion";
import { Button, Field, Input } from "@/components/ui/primitives";
import { InlineAlert } from "@/components/ui/states";
import { useAuth } from "@/context/AuthContext";
import { authApi } from "@/lib/services";
import { changePasswordSchema, fieldErrors, profileSchema, type FieldErrors } from "@/lib/auth-schema";
import { getErrorMessage, shortAddress } from "@/lib/utils";

function Section({ icon, title, description, children }: { icon: React.ReactNode; title: string; description: string; children: React.ReactNode }) {
  return (
    <GlassCard className="p-6">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-emerald-500/10 p-2.5 text-emerald-400">{icon}</span>
        <div>
          <h2 className="text-base font-semibold text-zinc-50">{title}</h2>
          <p className="mt-0.5 text-sm text-zinc-400">{description}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </GlassCard>
  );
}

/* ---------------- name ---------------- */
function ProfileForm() {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => setName(user?.name ?? ""), [user?.name]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const invalid = fieldErrors(profileSchema.safeParse({ name }));
    setErrors(invalid ?? {});
    if (invalid) return;
    setSaving(true);
    try {
      await updateProfile(name.trim());
      toast.success("Profile updated");
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not update your profile"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5 sm:grid-cols-2">
      <Field label="Full name" htmlFor="name" error={errors.name}>
        <Input id="name" value={name} error={errors.name} autoComplete="name" onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Email" htmlFor="email" hint="Your sign-in email cannot be changed.">
        <Input id="email" value={user?.email ?? ""} disabled readOnly />
      </Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button type="submit" isLoading={saving} disabled={name.trim() === (user?.name ?? "")}>Save changes</Button>
        <RoleBadge role={user?.role} />
      </div>
    </form>
  );
}

/* ---------------- identity ---------------- */
function IdentitySection() {
  const { hasWallet, address, unlinkWallet, user } = useAuth();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [removing, setRemoving] = useState(false);

  if (!hasWallet || !address) {
    return (
      <div className="space-y-3">
        <VerifyIdentityCard />
        <p className="text-xs text-zinc-500">You only do this once. It lets the blockchain confirm that each ballot comes from a registered voter.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-4">
        <div className="flex items-center gap-3">
          <BadgeCheck size={22} className="text-emerald-400" aria-hidden />
          <div>
            <p className="text-sm font-semibold text-emerald-200">Identity verified</p>
            <p className="mt-0.5 flex items-center gap-1 font-mono text-xs text-zinc-300" title={address}>
              {shortAddress(address, 8, 6)} <CopyButton value={address} label="Copy voting account address" />
            </p>
          </div>
        </div>
        <Button variant="ghost" size="sm" icon={<Trash2 size={14} />} onClick={() => setConfirmOpen(true)} disabled={!user?.hasPassword}>
          Remove
        </Button>
      </div>
      <p className="text-xs text-zinc-500">
        This account is your voter identity on the blockchain. Once you are registered in an election or have voted, it can no longer be changed.
      </p>

      <ConfirmDialog
        open={confirmOpen}
        title="Remove verified identity?"
        confirmLabel="Remove"
        tone="danger"
        isLoading={removing}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={async () => {
          setRemoving(true);
          const ok = await unlinkWallet();
          setRemoving(false);
          if (ok) {
            setConfirmOpen(false);
            toast.success("Verified identity removed");
          }
        }}
        description="You will need to verify again before you can vote. This is only possible while the account is not part of any election."
      />
    </div>
  );
}

/* ---------------- password ---------------- */
function PasswordForm() {
  const [values, setValues] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const invalid = fieldErrors(changePasswordSchema.safeParse(values));
    setErrors(invalid ?? {});
    if (invalid) return;
    setSaving(true);
    try {
      await authApi.changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      setValues({ currentPassword: "", newPassword: "", confirm: "" });
      toast.success("Password updated");
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not update your password"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-md space-y-5">
      {formError && <InlineAlert tone="red">{formError}</InlineAlert>}
      <Field label="Current password" htmlFor="currentPassword" error={errors.currentPassword}>
        <PasswordInput id="currentPassword" autoComplete="current-password" value={values.currentPassword} error={errors.currentPassword} onChange={set("currentPassword")} />
      </Field>
      <Field label="New password" htmlFor="newPassword" error={errors.newPassword} hint="At least 8 characters, with a letter and a number.">
        <PasswordInput id="newPassword" autoComplete="new-password" value={values.newPassword} error={errors.newPassword} onChange={set("newPassword")} />
        <PasswordStrength password={values.newPassword} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirmPassword" error={errors.confirm}>
        <PasswordInput id="confirmPassword" autoComplete="new-password" value={values.confirm} error={errors.confirm} onChange={set("confirm")} />
      </Field>
      <Button type="submit" isLoading={saving}>Update password</Button>
    </form>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const { user, logout } = useAuth();

  return (
    <PageEnter className="max-w-3xl space-y-6">
      <StaggerItem><PageHeader title="Account settings" description="Manage your details, voter identity and password." /></StaggerItem>
      <StaggerItem>
        <Section icon={<User size={18} />} title="Profile" description="How your name appears in ChainVote."><ProfileForm /></Section>
      </StaggerItem>
      <StaggerItem>
        <Section icon={<ShieldCheck size={18} />} title="Voter identity" description="Verify once so your ballots can be confirmed."><IdentitySection /></Section>
      </StaggerItem>
      {user?.hasPassword && (
        <StaggerItem>
          <Section icon={<KeyRound size={18} />} title="Password" description="Use a strong password you do not use anywhere else."><PasswordForm /></Section>
        </StaggerItem>
      )}
      <StaggerItem>
        <GlassCard className="flex flex-wrap items-center justify-between gap-3 p-6">
          <div>
            <h2 className="text-base font-semibold text-zinc-50">Sign out</h2>
            <p className="mt-0.5 text-sm text-zinc-400">End your session on this device.</p>
          </div>
          <Button variant="secondary" icon={<LogOut size={16} />} onClick={() => { logout(); router.push("/login"); }}>Sign out</Button>
        </GlassCard>
      </StaggerItem>
    </PageEnter>
  );
}
