"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/primitives";
import { useAuth } from "@/context/AuthContext";

function Centered({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex min-h-[60vh] max-w-md items-center justify-center">{children}</div>;
}

/**
 * Client-side route guard. This is UX only: the backend re-checks the JWT and role on every API call,
 * and the smart contract enforces eligibility, so hiding a page here is never the security boundary.
 */
export function RequireAuth({ children, role }: { children: ReactNode; role?: "ADMIN" }) {
  const router = useRouter();
  const pathname = usePathname() ?? "/";
  const { isReady, isAuthenticated, isLoadingUser, user, isAdmin } = useAuth();

  // Signed out: go to the sign-in page and come back here afterwards.
  useEffect(() => {
    if (isReady && !isAuthenticated) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [isReady, isAuthenticated, pathname, router]);

  if (!isReady || !isAuthenticated || (!user && isLoadingUser) || !user) {
    return (
      <Centered>
        <Loader2 className="animate-spin text-emerald-400" aria-label="Loading" />
      </Centered>
    );
  }

  if (role === "ADMIN" && !isAdmin) {
    return (
      <Centered>
        <Card className="w-full p-8 text-center">
          <div className="mx-auto mb-4 w-fit rounded-full bg-amber-500/10 p-3 text-amber-400">
            <ShieldAlert size={22} />
          </div>
          <h1 className="text-lg font-semibold text-zinc-50">Administrator access required</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {user.email ? <span className="font-medium text-zinc-200">{user.email}</span> : "This account"} does not have the administrator role.
          </p>
          <Link href="/dashboard" className="mt-5 inline-block text-sm font-medium text-emerald-400 hover:underline">
            Go to your dashboard
          </Link>
        </Card>
      </Centered>
    );
  }

  return <>{children}</>;
}
