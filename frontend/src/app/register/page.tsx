"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { PasswordInput, PasswordStrength } from "@/components/auth/PasswordInput";
import { Button, Field, Input } from "@/components/ui/primitives";
import { InlineAlert } from "@/components/ui/states";
import { useAuth } from "@/context/AuthContext";
import { fieldErrors, registerSchema, type FieldErrors } from "@/lib/auth-schema";
import { getErrorMessage } from "@/lib/utils";

export default function RegisterPage() {
  const router = useRouter();
  const { isReady, isAuthenticated, register } = useAuth();
  const [values, setValues] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isReady && isAuthenticated && !isSubmitting) router.replace("/dashboard");
  }, [isReady, isAuthenticated, isSubmitting, router]);

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const invalid = fieldErrors(registerSchema.safeParse(values));
    setErrors(invalid ?? {});
    if (invalid) return;

    setIsSubmitting(true);
    try {
      await register(values.name.trim(), values.email.trim(), values.password);
      router.replace("/dashboard");
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not create your account. Please try again."));
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes a minute. You can verify your voter identity later, in Settings."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-emerald-400 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {formError && <InlineAlert tone="red">{formError}</InlineAlert>}
        <Field label="Full name" htmlFor="name" error={errors.name}>
          <Input id="name" autoComplete="name" autoFocus value={values.name} error={errors.name} onChange={set("name")} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <Input id="email" type="email" autoComplete="email" value={values.email} error={errors.email} onChange={set("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password} hint="At least 8 characters, with a letter and a number.">
          <PasswordInput id="password" autoComplete="new-password" value={values.password} error={errors.password} onChange={set("password")} />
          <PasswordStrength password={values.password} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm}>
          <PasswordInput id="confirm" autoComplete="new-password" value={values.confirm} error={errors.confirm} onChange={set("confirm")} />
        </Field>
        <Button type="submit" className="w-full" isLoading={isSubmitting} icon={<UserPlus size={16} />}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
