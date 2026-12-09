import { AlertCircle, CheckCircle2, Circle, Loader2, MinusCircle } from "lucide-react";
import type { StepState } from "@/lib/deploy-election";
import { cn } from "@/lib/utils";

const ICONS = {
  pending: <Circle size={18} className="text-zinc-600" aria-hidden />,
  running: <Loader2 size={18} className="animate-spin text-emerald-400" aria-hidden />,
  done: <CheckCircle2 size={18} className="text-emerald-400" aria-hidden />,
  error: <AlertCircle size={18} className="text-red-400" aria-hidden />,
  skipped: <MinusCircle size={18} className="text-zinc-600" aria-hidden />,
} as const;

const STATUS_TEXT = { pending: "Waiting", running: "In progress", done: "Done", error: "Failed", skipped: "Skipped" } as const;

export function DeploymentProgress({ steps }: { steps: StepState[] }) {
  return (
    <ol className="space-y-3" aria-live="polite">
      {steps.map((step) => (
        <li key={step.id} className={cn("flex gap-3 rounded-xl border p-4", step.status === "error" ? "border-red-500/30 bg-red-500/10" : "border-white/10 bg-zinc-900")}>
          <span className="mt-0.5">{ICONS[step.status]}</span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-50">
              {step.label} <span className="sr-only">({STATUS_TEXT[step.status]})</span>
            </p>
            {step.detail && step.status !== "error" && <p className="mt-0.5 break-all text-xs text-zinc-400">{step.detail}</p>}
            {step.error && <p className="mt-1 text-xs text-red-300">{step.error}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
