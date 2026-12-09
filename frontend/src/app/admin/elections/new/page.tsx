"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ClipboardCheck, FileText, Rocket, Settings2, Users } from "lucide-react";
import { VerifyIdentityCard } from "@/components/auth/VerifyIdentityCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge, Button, Card, Field, Input, Textarea } from "@/components/ui/primitives";
import { GlassCard } from "@/components/ui/glass";
import { InlineAlert } from "@/components/ui/states";
import { AddressLink } from "@/components/ui/chain";
import { CandidateEditor, newCandidate } from "@/components/admin/CandidateEditor";
import { DeploymentProgress } from "@/components/admin/DeploymentProgress";
import { VerifiedVoterPicker } from "@/components/admin/VerifiedVoterPicker";
import { useAuth } from "@/context/AuthContext";
import { ElectionDeployment, type StepState } from "@/lib/deploy-election";
import {
  CATEGORIES,
  MAX_RULES_LENGTH,
  parseWalletList,
  validateCandidates,
  validateDetails,
  type CandidateDraft,
  type DetailsValues,
  type FieldErrors,
  type SettingsValues,
} from "@/lib/election-schema";
import { requestWalletSigner } from "@/lib/metamask";
import { cn, formatDateTime, getErrorMessage, nowForDateTimeInput, shortAddress } from "@/lib/utils";

const STEPS = [
  { label: "Basic info", icon: FileText },
  { label: "Candidates", icon: Users },
  { label: "Voting settings", icon: Settings2 },
  { label: "Review and publish", icon: ClipboardCheck },
] as const;

/** Human duration such as "2 days 3 hours" between two datetime-local values. */
function describeDuration(start: string, end: string): string | null {
  const ms = new Date(end).getTime() - new Date(start).getTime();
  if (!start || !end || Number.isNaN(ms) || ms <= 0) return null;
  const minutes = Math.round(ms / 60000);
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  return [d && `${d} day${d > 1 ? "s" : ""}`, h && `${h} hour${h > 1 ? "s" : ""}`, !d && m && `${m} minute${m > 1 ? "s" : ""}`].filter(Boolean).join(" ") || null;
}

function Stepper({ step, locked }: { step: number; locked: boolean }) {
  return (
    <nav aria-label="Progress" className="mb-8">
      <ol className="flex items-center">
        {STEPS.map((s, i) => {
          const done = i < step;
          const current = i === step;
          const Icon = s.icon;
          return (
            <li key={s.label} aria-current={current ? "step" : undefined} className={cn("flex items-center", i < STEPS.length - 1 && "flex-1")}>
              <div className="flex items-center gap-2.5">
                <motion.span
                  animate={{ scale: current ? 1.08 : 1 }}
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition-colors",
                    current ? "border-emerald-400 bg-emerald-500 text-zinc-950 shadow-glow" : done ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300" : "border-white/15 bg-white/[0.04] text-zinc-500"
                  )}
                >
                  {done ? <Check size={16} strokeWidth={3} aria-hidden /> : <Icon size={16} aria-hidden />}
                </motion.span>
                <span className={cn("hidden text-sm font-medium md:block", current ? "text-zinc-50" : done ? "text-zinc-300" : "text-zinc-500")}>
                  <span className="sr-only">Step {i + 1}: </span>
                  {s.label}
                </span>
              </div>
              {i < STEPS.length - 1 && (
                <span className="mx-3 h-px flex-1 overflow-hidden rounded bg-white/10" aria-hidden>
                  <motion.span className="block h-full bg-gradient-to-r from-emerald-400 to-cyan-400" initial={false} animate={{ width: done ? "100%" : "0%" }} transition={{ duration: 0.4 }} />
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {locked && <p className="mt-3 text-xs text-zinc-500">Publishing has started, so the form is locked. Use Retry or Continue below if a step fails.</p>}
    </nav>
  );
}

const StepPanel = ({ children }: { children: React.ReactNode; stepKey: number }) => (
  <motion.div initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.25 }}>
    {children}
  </motion.div>
);

export default function CreateElectionPage() {
  const { address, hasWallet } = useAuth();
  const [step, setStep] = useState(0);
  const [details, setDetails] = useState<DetailsValues>({ title: "", description: "", startTime: "", endTime: "" });
  const [settings, setSettings] = useState<SettingsValues>({ category: "General", rules: "" });
  const [detailErrors, setDetailErrors] = useState<FieldErrors>({});
  const [candidates, setCandidates] = useState<CandidateDraft[]>(() => [newCandidate(), newCandidate()]);
  const [candidateErrors, setCandidateErrors] = useState<Record<string, FieldErrors>>({});
  const [candidateListError, setCandidateListError] = useState<string | null>(null);
  const [voterText, setVoterText] = useState("");

  const [deploySteps, setDeploySteps] = useState<StepState[] | null>(null);
  const [isDeploying, setIsDeploying] = useState(false);
  const [result, setResult] = useState<{ electionId: string; contractAddress: string } | null>(null);
  const deployment = useRef<ElectionDeployment | null>(null);

  const wallets = useMemo(() => parseWalletList(voterText), [voterText]);
  const selectedWallets = useMemo(() => new Set(wallets.valid), [wallets.valid]);
  const locked = deploySteps !== null; // once a deployment has started the inputs must not change underneath it
  const duration = describeDuration(details.startTime, details.endTime);

  // Warn before leaving while transactions are being signed or a deployment is half-finished.
  useEffect(() => {
    if (!locked || result) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [locked, result]);

  const setDetail = (key: keyof DetailsValues, value: string) => {
    setDetails((d) => ({ ...d, [key]: value }));
    setDetailErrors((e) => ({ ...e, [key]: "" }));
  };

  const addVoters = (toAdd: string[]) => setVoterText((text) => [text.trim(), ...toAdd].filter(Boolean).join("\n"));

  /** validateDetails checks all four fields at once; each step only owns some of them. */
  const detailErrorsFor = (keys: (keyof DetailsValues)[]): FieldErrors => {
    const all = validateDetails(details);
    return Object.fromEntries(Object.entries(all).filter(([k]) => keys.includes(k as keyof DetailsValues)));
  };

  const goNext = () => {
    if (step === 0) {
      const errors = detailErrorsFor(["title", "description"]);
      setDetailErrors(errors);
      if (Object.keys(errors).length) return;
    }
    if (step === 1) {
      const v = validateCandidates(candidates);
      setCandidateErrors(v.byCandidate);
      setCandidateListError(v.listError);
      if (v.listError || Object.keys(v.byCandidate).length) return;
    }
    if (step === 2) {
      const errors = detailErrorsFor(["startTime", "endTime"]);
      setDetailErrors(errors);
      if (Object.keys(errors).length || wallets.invalid.length > 0) return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const startDeployment = async () => {
    // Re-validate everything: the clock may have moved past the start time while the form was open.
    const dErrors = validateDetails(details);
    const cValidation = validateCandidates(candidates);
    if (Object.keys(dErrors).length || cValidation.listError || Object.keys(cValidation.byCandidate).length) {
      setDetailErrors(dErrors);
      setCandidateErrors(cValidation.byCandidate);
      setCandidateListError(cValidation.listError);
      setStep(dErrors.title || dErrors.description ? 0 : Object.keys(dErrors).length ? 2 : 1);
      toast.error("Please fix the highlighted fields before publishing.");
      return;
    }

    // The election is deployed by the verified account, so make sure the wallet that is open is that one.
    if (!deployment.current) {
      try {
        const { address: current } = await requestWalletSigner();
        if (!address || current.toLowerCase() !== address.toLowerCase()) {
          toast.error(`Switch to your verified account (${shortAddress(address)}) in your wallet, then publish again.`);
          return;
        }
      } catch (err) {
        toast.error(getErrorMessage(err, "Could not reach your wallet."));
        return;
      }
      deployment.current = new ElectionDeployment({ details, candidates, voters: wallets.valid, settings }, setDeploySteps);
      setDeploySteps(deployment.current.getSteps());
    }

    setIsDeploying(true);
    try {
      const done = await deployment.current.run();
      setResult(done);
      toast.success("Election published");
    } catch {
      // The failing step already shows its own error message; the person can retry from there.
    } finally {
      setIsDeploying(false);
    }
  };

  const failedStep = deploySteps?.find((s) => s.status === "error");

  /* ---------------- result ---------------- */
  if (result) {
    return (
      <>
        <PageHeader title="Election published" />
        <GlassCard className="mx-auto max-w-xl p-8 text-center">
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
            <CheckCircle2 size={52} className="mx-auto text-emerald-400" aria-hidden />
          </motion.div>
          <h2 className="mt-4 text-lg font-semibold text-zinc-50">{details.title}</h2>
          <p className="mt-1 text-sm text-zinc-400">
            It is saved as a draft. Open it to review everything, then start the election when you are ready for voting to begin.
          </p>
          <div className="mt-4 flex justify-center"><AddressLink address={result.contractAddress} full className="break-all" /></div>
          <div className="mt-6 flex justify-center gap-3">
            <Link href={`/admin/elections/${result.electionId}`}><Button>Open election</Button></Link>
            <Link href="/admin/elections"><Button variant="secondary">All elections</Button></Link>
          </div>
        </GlassCard>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Create election" description="Four short steps. Publishing deploys the election contract and asks you to approve several transactions in your wallet." />
      <Stepper step={step} locked={locked} />

      <div className="max-w-3xl">
        <AnimatePresence mode="wait" initial={false}>
          {/* ---- step 1: basic info ---- */}
          {step === 0 && (
            <StepPanel key={0} stepKey={0}>
              <Card className="space-y-5 p-6">
                <Field label="Election title" htmlFor="title" error={detailErrors.title} required hint="Stored on the blockchain, so it cannot be changed later.">
                  <Input id="title" value={details.title} maxLength={150} error={detailErrors.title} disabled={locked} onChange={(e) => setDetail("title", e.target.value)} />
                </Field>
                <Field label="Description" htmlFor="description" error={detailErrors.description} required>
                  <Textarea id="description" value={details.description} maxLength={2000} error={detailErrors.description} disabled={locked} onChange={(e) => setDetail("description", e.target.value)} />
                </Field>
                <fieldset disabled={locked}>
                  <legend className="mb-1.5 text-sm font-medium text-zinc-200">Category</legend>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Election category">
                    {CATEGORIES.map((c) => {
                      const on = settings.category === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => setSettings((s) => ({ ...s, category: c }))}
                          className={cn("rounded-full border px-3.5 py-1.5 text-sm transition-colors disabled:opacity-60", on ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200" : "border-white/15 text-zinc-300 hover:bg-white/[0.07]")}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </Card>
            </StepPanel>
          )}

          {/* ---- step 2: candidates ---- */}
          {step === 1 && (
            <StepPanel key={1} stepKey={1}>
              <CandidateEditor
                candidates={candidates}
                errors={candidateErrors}
                listError={candidateListError}
                disabled={locked}
                onChange={(next) => {
                  setCandidates(next);
                  setCandidateListError(null);
                }}
              />
            </StepPanel>
          )}

          {/* ---- step 3: voting settings ---- */}
          {step === 2 && (
            <StepPanel key={2} stepKey={2}>
              <div className="space-y-6">
                <Card className="space-y-5 p-6">
                  <h2 className="text-base font-semibold text-zinc-50">Schedule</h2>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Voting opens" htmlFor="start" error={detailErrors.startTime} required>
                      <Input id="start" type="datetime-local" min={nowForDateTimeInput()} value={details.startTime} error={detailErrors.startTime} disabled={locked} onChange={(e) => setDetail("startTime", e.target.value)} />
                    </Field>
                    <Field label="Voting closes" htmlFor="end" error={detailErrors.endTime} required hint="Shown in your local time zone.">
                      <Input id="end" type="datetime-local" min={details.startTime || nowForDateTimeInput()} value={details.endTime} error={detailErrors.endTime} disabled={locked} onChange={(e) => setDetail("endTime", e.target.value)} />
                    </Field>
                  </div>
                  {duration && <p className="text-sm text-zinc-400">Voting will run for <strong className="text-zinc-100">{duration}</strong>.</p>}
                  <InlineAlert tone="blue">Results are published automatically once the election ends. Until then nobody sees a running tally.</InlineAlert>
                </Card>

                <Card className="space-y-4 p-6">
                  <h2 className="text-base font-semibold text-zinc-50">Eligible voters</h2>
                  <VerifiedVoterPicker selected={selectedWallets} disabled={locked} onAdd={addVoters} />
                  <Field
                    label="Voter list"
                    htmlFor="voters"
                    hint="One address per line, or separated by commas. Voters can only be registered before the election starts, so add them now."
                    error={wallets.invalid.length ? `${wallets.invalid.length} invalid address${wallets.invalid.length > 1 ? "es" : ""}: ${wallets.invalid.slice(0, 3).join(", ")}${wallets.invalid.length > 3 ? "…" : ""}` : undefined}
                  >
                    <Textarea id="voters" className="min-h-[140px] font-mono text-xs" value={voterText} disabled={locked} placeholder={"0xAbC…\n0xDeF…"} onChange={(e) => setVoterText(e.target.value)} />
                  </Field>
                  <p className="text-sm text-zinc-300">
                    <strong>{wallets.valid.length}</strong> voter{wallets.valid.length === 1 ? "" : "s"}
                    {wallets.duplicates > 0 && <span className="text-zinc-500"> · {wallets.duplicates} duplicate{wallets.duplicates > 1 ? "s" : ""} ignored</span>}
                  </p>
                  {wallets.valid.length === 0 && <InlineAlert tone="blue">You can skip this, but nobody will be able to vote until voters are registered.</InlineAlert>}
                </Card>

                <Card className="p-6">
                  <Field label="Voting rules" htmlFor="rules" hint="Optional. Shown to voters on the ballot page, for example eligibility or conduct notes." error={settings.rules.length > MAX_RULES_LENGTH ? `Keep the rules under ${MAX_RULES_LENGTH} characters` : undefined}>
                    <Textarea id="rules" value={settings.rules} maxLength={MAX_RULES_LENGTH} disabled={locked} onChange={(e) => setSettings((s) => ({ ...s, rules: e.target.value }))} />
                  </Field>
                </Card>
              </div>
            </StepPanel>
          )}

          {/* ---- step 4: review and publish ---- */}
          {step === 3 && (
            <StepPanel key={3} stepKey={3}>
              <div className="space-y-4">
                {!hasWallet && <VerifyIdentityCard />}

                {!deploySteps && (
                  <Card className="space-y-5 p-6">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold text-zinc-50">{details.title}</h2>
                        {settings.category && <Badge tone="slate">{settings.category}</Badge>}
                      </div>
                      <p className="mt-1.5 text-sm text-zinc-300">{details.description}</p>
                    </div>
                    <dl className="grid gap-4 text-sm sm:grid-cols-2">
                      <div><dt className="text-zinc-400">Opens</dt><dd className="font-medium text-zinc-100">{formatDateTime(details.startTime)}</dd></div>
                      <div><dt className="text-zinc-400">Closes</dt><dd className="font-medium text-zinc-100">{formatDateTime(details.endTime)}{duration && <span className="text-zinc-500"> ({duration})</span>}</dd></div>
                      <div className="sm:col-span-2"><dt className="text-zinc-400">Candidates ({candidates.length})</dt><dd className="font-medium text-zinc-100">{candidates.map((c) => c.name.trim()).join(", ")}</dd></div>
                      <div><dt className="text-zinc-400">Voters</dt><dd className="font-medium text-zinc-100">{wallets.valid.length}</dd></div>
                      <div><dt className="text-zinc-400">Rules</dt><dd className="font-medium text-zinc-100">{settings.rules.trim() ? "Included" : "None"}</dd></div>
                    </dl>
                    <InlineAlert tone="blue">
                      Publishing sends about {2 + candidates.length + Math.ceil(wallets.valid.length / 50)} wallet transactions and costs gas. If one fails you can retry and it carries on where it stopped.
                    </InlineAlert>
                  </Card>
                )}

                {deploySteps && <DeploymentProgress steps={deploySteps} />}

                {failedStep?.id === "photos" && (
                  <InlineAlert>
                    Photo upload failed. You can retry, or continue without photos (you can add them to candidate profiles later).
                    <Button variant="secondary" size="sm" className="ml-3" onClick={() => { deployment.current?.dropPhotos(); void startDeployment(); }}>
                      Continue without photos
                    </Button>
                  </InlineAlert>
                )}
              </div>
            </StepPanel>
          )}
        </AnimatePresence>

        {/* ---- navigation ---- */}
        <div className="mt-6 flex items-center justify-between">
          <Button variant="secondary" icon={<ArrowLeft size={16} />} disabled={step === 0 || locked} onClick={() => setStep((s) => s - 1)}>
            Back
          </Button>
          {step < STEPS.length - 1 ? (
            <Button onClick={goNext} disabled={step === 2 && wallets.invalid.length > 0}>
              Next <ArrowRight size={16} />
            </Button>
          ) : (
            <Button onClick={startDeployment} isLoading={isDeploying} disabled={!hasWallet} icon={<Rocket size={16} />}>
              {failedStep ? "Retry" : deploySteps ? "Continue" : "Publish election"}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
