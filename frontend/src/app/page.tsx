"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { EyeOff, Loader2, Lock, SearchCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { ShieldHeroArt } from "@/components/ui/art";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { useAuth } from "@/context/AuthContext";

const FEATURES = [
  { icon: Lock, title: "Encrypted and tamper resistant", body: "Every ballot is recorded on a public blockchain. Once it is in, nobody can change it." },
  { icon: EyeOff, title: "Your choice stays private", body: "The app records that you voted, never who you voted for. The servers cannot see your choice." },
  { icon: SearchCheck, title: "Transparent, auditable results", body: "Anyone can check the final tally independently. No trust in a single organisation needed." },
];

/** Landing page. Once signed in, admins go to the console and everyone else to the voter dashboard. */
export default function HomePage() {
  const router = useRouter();
  const { isReady, isAuthenticated, user, isAdmin } = useAuth();

  useEffect(() => {
    if (isAuthenticated && user) router.replace(isAdmin ? "/admin" : "/dashboard");
  }, [isAuthenticated, user, isAdmin, router]);

  const redirecting = !isReady || isAuthenticated;

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-zinc-50">
          <span className="rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 p-1.5 text-zinc-950 shadow-glow">
            <ShieldCheck size={18} aria-hidden />
          </span>
          ChainVote
        </span>
        {!redirecting && (
          <nav className="flex items-center gap-2" aria-label="Account">
            <Link href="/login"><Button variant="ghost" size="sm">Sign in</Button></Link>
            <Link href="/register"><Button size="sm">Create account</Button></Link>
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20 pt-10 sm:pt-16">
        <section className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
          <Stagger>
            <StaggerItem>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden /> Verifiable online voting
              </span>
            </StaggerItem>
            <StaggerItem>
              <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight text-white sm:text-6xl">
                Secure digital <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">democracy.</span>
              </h1>
            </StaggerItem>
            <StaggerItem>
              <p className="mt-5 max-w-xl text-lg text-zinc-400">
                Vote from anywhere with confidence. Every ballot is verifiable, every result is transparent, and your choice is yours alone.
              </p>
            </StaggerItem>
            <StaggerItem>
              <div className="mt-8 flex min-h-[44px] items-center gap-3">
                {redirecting ? (
                  <Loader2 className="animate-spin text-emerald-400" aria-label="Loading" />
                ) : (
                  <>
                    <Link href="/register"><Button>Get started</Button></Link>
                    <Link href="/login"><Button variant="secondary">I already have an account</Button></Link>
                  </>
                )}
              </div>
            </StaggerItem>
          </Stagger>

          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: "easeOut" }} className="flex justify-center">
            <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}>
              <ShieldHeroArt className="h-64 w-64 sm:h-80 sm:w-80" />
            </motion.div>
          </motion.div>
        </section>

        <Stagger className="mt-20 grid gap-4 md:grid-cols-3" delay={0.3}>
          {FEATURES.map((f) => (
            <StaggerItem key={f.title}>
              <div className="glass glass-hover h-full rounded-2xl p-6">
                <span className="inline-flex rounded-xl bg-emerald-500/10 p-2.5 text-emerald-400"><f.icon size={20} aria-hidden /></span>
                <h2 className="mt-4 text-base font-semibold text-zinc-50">{f.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{f.body}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </main>
    </div>
  );
}
