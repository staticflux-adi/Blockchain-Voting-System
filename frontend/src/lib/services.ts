import api from "@/lib/api";
import type {
  AdminElectionRow,
  ApiEnvelope,
  AuthSession,
  AuthUser,
  DashboardStats,
  ElectionOverview,
  ElectionRecord,
  ElectionResults,
  Paginated,
  Phase,
  TxType,
  VoteHistoryItem,
  VoteRow,
  VoterDashboard,
  VoterElection,
  VoterElectionDetail,
  VerifiedVoter,
  VoterRow,
} from "@/types";

/** Every backend response is { success, message, data }. Unwrap it so callers get `data` directly. */
async function unwrap<T>(request: Promise<{ data: ApiEnvelope<T> }>): Promise<T> {
  const response = await request;
  return response.data.data;
}

type ListParams = { page?: number; limit?: number; q?: string };

export const authApi = {
  me: () => unwrap<AuthUser>(api.get("/auth/me")),
  register: (body: { name: string; email: string; password: string }) => unwrap<AuthSession>(api.post("/auth/register", body)),
  login: (body: { email: string; password: string }) => unwrap<AuthSession>(api.post("/auth/login", body)),
  updateProfile: (body: { name: string }) => unwrap<AuthUser>(api.patch("/auth/profile", body)),
  changePassword: (body: { currentPassword: string; newPassword: string }) => unwrap<null>(api.post("/auth/change-password", body)),
  walletNonce: (walletAddress: string) => unwrap<{ message: string; nonce: string }>(api.get("/auth/wallet/nonce", { params: { walletAddress } })),
  linkWallet: (body: { walletAddress: string; signature: string }) => unwrap<AuthSession>(api.post("/auth/wallet/link", body)),
  unlinkWallet: () => unwrap<AuthUser>(api.delete("/auth/wallet")),
};

export const adminApi = {
  stats: () => unwrap<DashboardStats>(api.get("/admin/dashboard/stats")),

  listElections: (params: ListParams & { phase?: Phase }) =>
    unwrap<Paginated<AdminElectionRow>>(api.get("/admin/elections", { params })),
  overview: (id: string) => unwrap<ElectionOverview>(api.get(`/admin/elections/${id}/overview`)),
  saveSettings: (id: string, body: { category: string | null; rules: string | null }) =>
    unwrap<{ category: string | null; rules: string | null }>(api.put(`/admin/elections/${id}/settings`, body)),
  verifiedVoters: (params: ListParams) => unwrap<Paginated<VerifiedVoter>>(api.get("/admin/verified-voters", { params })),
  updateElection: (id: string, body: { title?: string; description?: string }) =>
    unwrap<ElectionRecord>(api.patch(`/admin/elections/${id}`, body)),

  voters: (id: string, params: ListParams & { status?: string }) =>
    unwrap<Paginated<VoterRow>>(api.get(`/admin/elections/${id}/voters`, { params })),
  votes: (id: string, params: ListParams) =>
    unwrap<Paginated<VoteRow> & { note: string }>(api.get(`/admin/elections/${id}/votes`, { params })),
  bulkRegisterVoters: (id: string, walletAddresses: string[]) =>
    unwrap<{ requested: number; newlyRegistered: number }>(api.post(`/admin/elections/${id}/voters/bulk`, { walletAddresses })),

  recordTransaction: (id: string, body: { txHash: string; txType: Extract<TxType, "CREATE_ELECTION" | "REGISTER" | "END_ELECTION"> }) =>
    unwrap<unknown>(api.post(`/admin/elections/${id}/transactions`, body)),
  recordEvent: (id: string, body: { action: "ELECTION_STARTED_ONCHAIN" | "ELECTION_PAUSED" | "ELECTION_RESUMED"; txHash?: string }) =>
    unwrap<unknown>(api.post(`/admin/elections/${id}/events`, body)),

  uploadCandidatePhoto: async (file: File) => {
    const form = new FormData();
    form.append("photo", file);
    return unwrap<{ ipfsHash: string }>(api.post("/admin/candidates/upload", form));
  },
  registerCandidate: (body: {
    electionId: string;
    onChainId: number;
    name: string;
    party?: string;
    bio?: string;
    ipfsPhotoHash?: string;
  }) => unwrap<{ id: string }>(api.post("/admin/candidates", body)),
  updateCandidate: (id: string, body: { party?: string | null; bio?: string | null; ipfsPhotoHash?: string | null }) =>
    unwrap<{ id: string }>(api.patch(`/admin/candidates/${id}`, body)),

  // Pre-existing endpoints, reused as they are
  createElection: (body: {
    title: string;
    description: string;
    contractAddress: string;
    startTime: string;
    endTime: string;
  }) => unwrap<ElectionRecord>(api.post("/elections", body)),
  activateElection: (id: string) => unwrap<ElectionRecord>(api.patch(`/elections/${id}/activate`)),
  endElection: (id: string) => unwrap<ElectionRecord>(api.patch(`/elections/${id}/end`)),

  /** The export endpoint is auth-protected, so download it through axios and hand back a Blob. */
  exportResults: async (id: string): Promise<Blob> => {
    const response = await api.get(`/admin/elections/${id}/export`, { responseType: "blob" });
    return response.data as Blob;
  },
};

export const voterApi = {
  dashboard: () => unwrap<VoterDashboard>(api.get("/voter/dashboard")),
  elections: (params: { phase?: Exclude<Phase, "draft"> | "all"; page?: number; limit?: number }) =>
    unwrap<Paginated<VoterElection>>(api.get("/voter/elections", { params })),
  election: (id: string) => unwrap<VoterElectionDetail>(api.get(`/voter/elections/${id}`)),
  results: (id: string) => unwrap<ElectionResults>(api.get(`/voter/elections/${id}/results`)),

  // Pre-existing endpoint
  history: () => unwrap<VoteHistoryItem[]>(api.get("/votes/history")),
};
