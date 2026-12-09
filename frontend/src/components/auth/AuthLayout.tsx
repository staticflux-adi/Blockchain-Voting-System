"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { ShieldHeroArt } from "@/components/ui/art";
import { AnimatedCheck } from "@/components/ui/glass";
import { FadeIn } from "@/components/ui/motion";

const POINTS = ["Your vote is encrypted", "Recorded on a public blockchain", "Your choice is never stored by this app", "Anyone can audit the results"];

/** Split layout shared by the sign-in and sign-up pages: brand story on the left, the form on the right. */
export function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden border-r border-white/10 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Link href="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-zinc-50">
          <span className="rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 p-1.5 text-zinc-950 shadow-glow">
            <ShieldCheck size={18} aria-hidden />
          </span>
          ChainVote
        </Link>

        <div>
          <ShieldHeroArt className="mb-8 h-52 w-52" />
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-white">
            Secure digital
            <br />
            democracy.
          </h2>
          <p className="mt-3 max-w-md text-zinc-400">Vote from anywhere with confidence. Every ballot is verifiable, and nobody can see how you voted.</p>
          <ul className="mt-8 space-y-3.5">
            {POINTS.map((p, i) => (
              <li key={p} className="flex items-center gap-3 text-sm text-zinc-200">
                <AnimatedCheck delay={0.2 + i * 0.25} />
                {p}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-zinc-600">© {new Date().getFullYear()} ChainVote</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <FadeIn className="w-full max-w-md">
          <Link href="/" className="mb-8 flex items-center gap-2.5 text-lg font-bold tracking-tight text-zinc-50 lg:hidden">
            <span className="rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 p-1.5 text-zinc-950">
              <ShieldCheck size={18} aria-hidden />
            </span>
            ChainVote
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-white">{title}</h1>
          <p className="mt-1.5 text-sm text-zinc-400">{subtitle}</p>
          <div className="glass mt-7 rounded-2xl p-6">{children}</div>
          <div className="mt-5 text-center text-sm text-zinc-400">{footer}</div>
        </FadeIn>
      </main>
    </div>
  );
}
