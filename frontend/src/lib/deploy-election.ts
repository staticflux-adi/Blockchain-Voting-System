import { adminApi } from "@/lib/services";
import { addCandidateOnChain, createElectionOnChain, registerVotersOnChain } from "@/lib/admin-contract";
import type { CandidateDraft, DetailsValues, SettingsValues } from "@/lib/election-schema";
import { getErrorMessage, localInputToUnix } from "@/lib/utils";

/**
 * Orchestrates "create election" across the three systems involved:
 *   IPFS (photos)  ->  blockchain (contract + candidates + voters)  ->  Postgres (mirror)
 *
 * A wizard that signs many MetaMask transactions WILL sometimes fail half-way (rejected prompt, gas,
 * flaky RPC). So the class remembers exactly which pieces already succeeded and run() can be called
 * again to continue, without deploying a second contract or adding a candidate twice.
 */

export type StepId = "photos" | "create" | "save" | "settings" | "candidates" | "voters";
export type StepStatus = "pending" | "running" | "done" | "error" | "skipped";

export interface StepState {
  id: StepId;
  label: string;
  status: StepStatus;
  detail?: string;
  error?: string;
}

export interface DeploymentInput {
  details: DetailsValues;
  candidates: CandidateDraft[];
  voters: string[]; // already validated + de-duplicated, lowercase
  /** optional category / rules shown to voters */
  settings?: SettingsValues;
}

const VOTER_BATCH_SIZE = 50; // keeps each registration transaction comfortably inside the block gas limit

interface CandidateProgress {
  onChainId?: number;
  saved: boolean;
}

interface VoterBatchProgress {
  wallets: string[];
  txHash?: string;
  recorded: boolean;
  saved: boolean;
}

export class ElectionDeployment {
  electionId: string | null = null;
  contractAddress: string | null = null;

  private steps: StepState[];
  private photoHashes: (string | null)[];
  private photosDropped = false;
  private createTxHash: string | null = null;
  private createTxRecorded = false;
  private settingsSaved = false;
  private candidateProgress: CandidateProgress[];
  private voterBatches: VoterBatchProgress[];

  constructor(
    private readonly input: DeploymentInput,
    private readonly onUpdate: (steps: StepState[]) => void
  ) {
    this.photoHashes = input.candidates.map(() => null);
    this.candidateProgress = input.candidates.map(() => ({ saved: false }));
    this.voterBatches = [];
    for (let i = 0; i < input.voters.length; i += VOTER_BATCH_SIZE) {
      this.voterBatches.push({ wallets: input.voters.slice(i, i + VOTER_BATCH_SIZE), recorded: false, saved: false });
    }

    const hasPhotos = input.candidates.some((c) => c.photo);
    this.steps = [
      { id: "photos", label: "Upload candidate photos to IPFS", status: hasPhotos ? "pending" : "skipped" },
      { id: "create", label: "Deploy the election on-chain", status: "pending" },
      { id: "save", label: "Save election details", status: "pending" },
      { id: "settings", label: "Save category and voting rules", status: input.settings && (input.settings.category || input.settings.rules.trim()) ? "pending" : "skipped" },
      { id: "candidates", label: "Add candidates on-chain", status: "pending" },
      { id: "voters", label: "Register voters on-chain", status: this.voterBatches.length ? "pending" : "skipped" },
    ];
  }

  getSteps(): StepState[] {
    return this.steps.map((s) => ({ ...s }));
  }

  /** User chose to carry on without photos (e.g. the IPFS pinning service is unavailable). */
  dropPhotos(): void {
    this.photosDropped = true;
    this.photoHashes = this.photoHashes.map(() => null);
    this.patch("photos", { status: "skipped", error: undefined, detail: "Continuing without photos" });
  }

  /** Runs every step that has not completed yet. Throws after marking the failing step as "error". */
  async run(): Promise<{ electionId: string; contractAddress: string }> {
    await this.stepPhotos();
    await this.stepCreate();
    await this.stepSave();
    await this.stepSettings();
    await this.stepCandidates();
    await this.stepVoters();
    return { electionId: this.electionId as string, contractAddress: this.contractAddress as string };
  }

  /* ---------------- steps ---------------- */

  private async stepPhotos() {
    const step = this.find("photos");
    if (step.status === "done" || step.status === "skipped" || this.photosDropped) return;

    await this.exec("photos", async () => {
      const total = this.input.candidates.filter((c) => c.photo).length;
      let done = 0;
      for (let i = 0; i < this.input.candidates.length; i += 1) {
        const photo = this.input.candidates[i].photo;
        if (!photo || this.photoHashes[i]) {
          if (photo) done += 1;
          continue;
        }
        this.patch("photos", { detail: `Uploading photo ${done + 1} of ${total}` });
        this.photoHashes[i] = (await adminApi.uploadCandidatePhoto(photo)).ipfsHash;
        done += 1;
      }
    });
  }

  private async stepCreate() {
    if (this.contractAddress) return;
    await this.exec("create", async () => {
      this.patch("create", { detail: "Confirm the transaction in MetaMask" });
      const { details } = this.input;
      const result = await createElectionOnChain({
        title: details.title.trim(),
        description: details.description.trim(),
        startUnix: localInputToUnix(details.startTime),
        endUnix: localInputToUnix(details.endTime),
      });
      this.contractAddress = result.contractAddress;
      this.createTxHash = result.txHash;
      this.patch("create", { detail: `Contract ${result.contractAddress}` });
    });
  }

  private async stepSave() {
    if (this.electionId && this.createTxRecorded) return;
    await this.exec("save", async () => {
      const { details } = this.input;
      if (!this.electionId) {
        const election = await adminApi.createElection({
          title: details.title.trim(),
          description: details.description.trim(),
          contractAddress: this.contractAddress as string,
          startTime: new Date(details.startTime).toISOString(),
          endTime: new Date(details.endTime).toISOString(),
        });
        this.electionId = election.id;
      }
      if (!this.createTxRecorded && this.createTxHash) {
        await adminApi.recordTransaction(this.electionId, { txHash: this.createTxHash, txType: "CREATE_ELECTION" });
        this.createTxRecorded = true;
      }
    });
  }

  private async stepSettings() {
    const step = this.find("settings");
    if (step.status === "skipped" || this.settingsSaved || !this.input.settings) return;
    await this.exec("settings", async () => {
      const { category, rules } = this.input.settings as SettingsValues;
      await adminApi.saveSettings(this.electionId as string, { category: category || null, rules: rules.trim() || null });
      this.settingsSaved = true;
    });
  }

  private async stepCandidates() {
    if (this.candidateProgress.every((c) => c.saved)) {
      this.patch("candidates", { status: "done" });
      return;
    }
    await this.exec("candidates", async () => {
      const total = this.input.candidates.length;
      for (let i = 0; i < total; i += 1) {
        const progress = this.candidateProgress[i];
        if (progress.saved) continue;
        const candidate = this.input.candidates[i];
        const photoHash = this.photoHashes[i];

        // 1) on-chain (skipped on retry if it already succeeded, otherwise the candidate would be added twice)
        if (progress.onChainId === undefined) {
          this.patch("candidates", { detail: `Candidate ${i + 1} of ${total}: confirm in MetaMask` });
          const result = await addCandidateOnChain(this.contractAddress as string, candidate.name.trim(), photoHash ?? "");
          progress.onChainId = result.onChainId;
        }
        // 2) database profile
        this.patch("candidates", { detail: `Candidate ${i + 1} of ${total}: saving profile` });
        await adminApi.registerCandidate({
          electionId: this.electionId as string,
          onChainId: progress.onChainId,
          name: candidate.name.trim(),
          party: candidate.party.trim() || undefined,
          bio: candidate.bio.trim() || undefined,
          ipfsPhotoHash: photoHash ?? undefined,
        });
        progress.saved = true;
      }
    });
  }

  private async stepVoters() {
    if (this.voterBatches.length === 0) return;
    if (this.voterBatches.every((b) => b.saved)) {
      this.patch("voters", { status: "done" });
      return;
    }
    await this.exec("voters", async () => {
      const total = this.voterBatches.length;
      for (let i = 0; i < total; i += 1) {
        const batch = this.voterBatches[i];
        if (batch.saved) continue;

        if (!batch.txHash) {
          this.patch("voters", { detail: `Batch ${i + 1} of ${total} (${batch.wallets.length} wallets): confirm in MetaMask` });
          batch.txHash = (await registerVotersOnChain(this.contractAddress as string, batch.wallets)).txHash;
        }
        if (!batch.recorded) {
          await adminApi.recordTransaction(this.electionId as string, { txHash: batch.txHash, txType: "REGISTER" });
          batch.recorded = true;
        }
        await adminApi.bulkRegisterVoters(this.electionId as string, batch.wallets);
        batch.saved = true;
      }
    });
  }

  /* ---------------- helpers ---------------- */

  private find(id: StepId): StepState {
    return this.steps.find((s) => s.id === id) as StepState;
  }

  private patch(id: StepId, changes: Partial<StepState>) {
    this.steps = this.steps.map((s) => (s.id === id ? { ...s, ...changes } : s));
    this.onUpdate(this.getSteps());
  }

  private async exec(id: StepId, fn: () => Promise<void>) {
    this.patch(id, { status: "running", error: undefined });
    try {
      await fn();
      this.patch(id, { status: "done" });
    } catch (err) {
      this.patch(id, { status: "error", error: getErrorMessage(err) });
      throw err;
    }
  }
}
