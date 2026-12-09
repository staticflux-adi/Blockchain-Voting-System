"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Button, Field, Input } from "@/components/ui/primitives";
import { InlineAlert } from "@/components/ui/states";
import { useAuth } from "@/context/AuthContext";
import { fieldErrors, loginSchema, safeNextPath, type FieldErrors } from "@/lib/auth-schema";
import { getErrorMessage } from "@/lib/utils";

export default function LoginPage() {
  const router = useRouter();
  const { isReady, isAuthenticated, login } = useAuth();
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const destination = () => safeNextPath(new URLSearchParams(window.location.search).get("next"), "/");

  // Already signed in: skip the form.
  useEffect(() => {
    if (isReady && isAuthenticated) router.replace(destination());
  }, [isReady, isAuthenticated, router]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const invalid = fieldErrors(loginSchema.safeParse(values));
    setErrors(invalid ?? {});
    if (invalid) return;

    setIsSubmitting(true);
    try {
      await login(values.email.trim(), values.password);
      router.replace(destination());
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not sign you in. Please try again."));
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to see your elections and cast your vote."
      footer={
        <>
          New to ChainVote?{" "}
          <Link href="/register" className="font-medium text-emerald-400 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {formError && <InlineAlert tone="red">{formError}</InlineAlert>}
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" autoFocus value={values.email} error={errors.email} onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <PasswordInput id="password" autoComplete="current-password" value={values.password} error={errors.password} onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))} />
        </Field>
        <Button type="submit" className="w-full" isLoading={isSubmitting} icon={<LogIn size={16} />}>
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
