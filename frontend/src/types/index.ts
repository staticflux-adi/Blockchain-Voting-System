export type Phase = "draft" | "upcoming" | "active" | "completed" | "cancelled";
export type ElectionStatus = "DRAFT" | "ACTIVE" | "ENDED" | "CANCELLED";
export type TxStatus = "PENDING" | "CONFIRMED" | "FAILED";
export type TxType = "REGISTER" | "VOTE" | "CREATE_ELECTION" | "END_ELECTION";
export type RegistrationStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  pagination: Pagination;
}

export interface AuthUser {
  id: string;
  /** null until the person links a wallet (email accounts start without one) */
  walletAddress: string | null;
  email: string | null;
  name?: string | null;
  role: "ADMIN" | "VOTER";
  createdAt: string;
  hasPassword?: boolean;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
}

/* ---------------- admin ---------------- */

export interface AuditEntry {
  id: string;
  action: string;
  createdAt: string;
  metadata?: Record<string, unknown> | null;
  actor?: { walletAddress: string | null; name?: string | null; email?: string | null } | null;
  election?: { id: string; title: string } | null;
}

export interface DashboardStats {
  elections: { total: number; draft: number; upcoming: number; active: number; completed: number; cancelled: number };
  voters: { uniqueRegistered: number };
  votes: { totalCast: number; source: "chain" | "database"; partial: boolean };
  turnoutByElection: { id: string; title: string; phase: Phase; votes: number; registered: number; turnoutPercent: number }[];
  votesTimeline: { date: string; votes: number }[];
  recentActivity: AuditEntry[];
}

export interface ElectionSettings {
  category: string | null;
  rules: string | null;
}

export interface AdminElectionRow {
  id: string;
  title: string;
  description: string;
  contractAddress: string;
  status: ElectionStatus;
  phase: Phase;
  startTime: string;
  endTime: string;
  createdAt: string;
  candidateCount: number;
  registrationCount: number;
  votesRecorded: number;
}

export interface ElectionRecord {
  id: string;
  title: string;
  description: string;
  contractAddress: string;
  status: ElectionStatus;
  phase: Phase;
  startTime: string;
  endTime: string;
  createdAt: string;
  ipfsManifestHash: string | null;
  creator: { walletAddress: string | null };
  settings?: ElectionSettings;
}

export interface OverviewCandidate {
  onChainId: number;
  name: string;
  voteCount: number | null;
  percent: number | null;
  party: string | null;
  bio: string | null;
  ipfsPhotoHash: string | null;
  profileId: string | null;
}

export interface TransactionRow {
  id: string;
  txHash: string;
  txType: TxType;
  status: TxStatus;
  blockNumber: number | null;
  createdAt: string;
  user: { walletAddress: string };
}

export interface ElectionOverview {
  election: ElectionRecord;
  candidates: OverviewCandidate[];
  stats: {
    totalVotes: number | null;
    registeredOnChain: number | null;
    registeredInDatabase: number;
    turnoutPercent: number | null;
    chainState: "CREATED" | "ACTIVE" | "ENDED" | null;
  };
  chain: { ok: true } | { ok: false; error: string };
  transactions: TransactionRow[];
  activity: AuditEntry[];
}

export interface VoterRow {
  id: string;
  walletAddress: string;
  status: RegistrationStatus;
  registeredAt: string;
  voteStatus: TxStatus | null;
}

export interface VoteRow {
  id: string;
  txHash: string;
  status: TxStatus;
  blockNumber: number | null;
  walletAddress: string;
  createdAt: string;
}

/* ---------------- voter ---------------- */

export interface VoterElection {
  id: string;
  title: string;
  description: string;
  contractAddress: string;
  startTime: string;
  endTime: string;
  phase: Phase;
  candidateCount: number;
  registered: boolean;
  voteStatus: TxStatus | null;
  voted: boolean;
  canVote: boolean;
  category: string | null;
  rules: string | null;
}

export interface BallotCandidate {
  onChainId: number;
  name: string;
  party: string | null;
  bio: string | null;
  ipfsPhotoHash: string | null;
}

/** One election as a voter sees it: their status plus the ballot. Never contains vote counts. */
export interface VoterElectionDetail extends VoterElection {
  candidates: BallotCandidate[];
}

export interface VoteHistoryItem {
  id: string;
  electionId: string;
  txHash: string;
  txType: TxType;
  status: TxStatus;
  blockNumber: number | null;
  createdAt: string;
  election: { id: string; title: string; contractAddress: string };
}

export interface VoterDashboard {
  counts: { active: number; upcoming: number; completed: number; myRegistrations: number; myVotes: number };
  awaitingMyVote: VoterElection[];
  recentVotes: VoteHistoryItem[];
}

export interface ResultCandidate {
  onChainId: number;
  name: string;
  voteCount: number;
  percent: number;
  party: string | null;
  ipfsPhotoHash: string | null;
}

export type ElectionResults =
  | {
      resultsAvailable: false;
      message: string;
      election: ResultsElection;
    }
  | {
      resultsAvailable: true;
      election: ResultsElection;
      totals: { votes: number; registered: number; turnoutPercent: number };
      candidates: ResultCandidate[];
      winner: ResultCandidate | null;
      tied: boolean;
      tiedCandidates: ResultCandidate[];
      source: "blockchain";
    };

export interface ResultsElection {
  id: string;
  title: string;
  description: string;
  contractAddress: string;
  startTime: string;
  endTime: string;
  phase: Phase;
}

export interface VerifiedVoter {
  id: string;
  name: string | null;
  email: string | null;
  walletAddress: string | null;
}
