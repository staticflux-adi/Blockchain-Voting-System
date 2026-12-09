const prisma = require("../config/db");
const { ApiResponse, ApiError, asyncHandler } = require("../utils/apiResponse");
const { uploadToIpfs } = require("../services/ipfs.service");
const { verifyVoteTransaction } = require("../services/blockchain.service");
const { getChainState, getChainStates, percentOf } = require("../services/electionStats.service");
const { getElectionPhase, phaseWhere } = require("../utils/electionPhase");
const { parsePagination, buildPagination } = require("../utils/pagination");
const { saveElectionSettings, getSettingsMap, EMPTY_SETTINGS } = require("../services/electionSettings.service");

const TIMELINE_DAYS = 14;
const MAX_BULK_VOTERS = 500;
// The chain, not Postgres, is the source of truth for tallies. Cap how many elections one
// dashboard request reads from the RPC provider.
const MAX_CHAIN_READS = 20;

const dayKey = (date) => date.toISOString().slice(0, 10);

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

const getDashboardStats = asyncHandler(async (req, res) => {
  const now = new Date();
  const since = new Date(now);
  since.setUTCDate(since.getUTCDate() - (TIMELINE_DAYS - 1));
  since.setUTCHours(0, 0, 0, 0);

  const [draft, upcoming, active, completed, cancelled, voterGroups, recentActivity, chainElections, timelineRows, confirmedVoteTx] =
    await Promise.all([
      prisma.election.count({ where: phaseWhere("draft", now) }),
      prisma.election.count({ where: phaseWhere("upcoming", now) }),
      prisma.election.count({ where: phaseWhere("active", now) }),
      prisma.election.count({ where: phaseWhere("completed", now) }),
      prisma.election.count({ where: phaseWhere("cancelled", now) }),
      prisma.voterRegistration.groupBy({ by: ["walletAddress"], where: { status: "APPROVED" } }),
      prisma.auditLog.findMany({
        take: 15,
        orderBy: { createdAt: "desc" },
        include: {
          actor: { select: { walletAddress: true, name: true, email: true } },
          election: { select: { id: true, title: true } },
        },
      }),
      prisma.election.findMany({
        where: { status: { in: ["ACTIVE", "ENDED"] } },
        orderBy: { createdAt: "desc" },
        take: MAX_CHAIN_READS,
        select: { id: true, title: true, contractAddress: true, status: true, startTime: true, endTime: true },
      }),
      // Parameterised tagged template: safe from SQL injection. Counts are cast to int (Prisma returns BigInt otherwise).
      prisma.$queryRaw`
        SELECT DATE_TRUNC('day', created_at) AS day, COUNT(*)::int AS votes
        FROM transactions
        WHERE tx_type = 'VOTE' AND status = 'CONFIRMED' AND created_at >= ${since}
        GROUP BY 1
        ORDER BY 1`,
      prisma.transaction.count({ where: { txType: "VOTE", status: "CONFIRMED" } }),
    ]);

  // Live tallies come from the chain.
  const states = await getChainStates(chainElections);
  let totalVotesCast = 0;
  let failedReads = 0;
  const turnoutByElection = [];
  for (const e of chainElections) {
    const state = states.get(e.contractAddress.toLowerCase());
    if (!state) {
      failedReads += 1;
      continue;
    }
    totalVotesCast += state.totalVotesCast;
    turnoutByElection.push({
      id: e.id,
      title: e.title,
      phase: getElectionPhase(e, now),
      votes: state.totalVotesCast,
      registered: state.totalRegistered,
      turnoutPercent: percentOf(state.totalVotesCast, state.totalRegistered),
    });
  }
  const allReadsFailed = chainElections.length > 0 && failedReads === chainElections.length;

  // Fill days with no votes so the chart has a continuous x-axis.
  const byDay = new Map(timelineRows.map((r) => [dayKey(new Date(r.day)), Number(r.votes)]));
  const votesTimeline = [];
  for (let i = 0; i < TIMELINE_DAYS; i += 1) {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    votesTimeline.push({ date: dayKey(d), votes: byDay.get(dayKey(d)) || 0 });
  }

  return ApiResponse.success(res, {
    elections: { total: draft + upcoming + active + completed + cancelled, draft, upcoming, active, completed, cancelled },
    voters: { uniqueRegistered: voterGroups.length },
    votes: {
      totalCast: allReadsFailed ? confirmedVoteTx : totalVotesCast,
      source: allReadsFailed ? "database" : "chain",
      partial: failedReads > 0 && !allReadsFailed,
    },
    turnoutByElection,
    votesTimeline,
    recentActivity,
  });
});

/* ------------------------------------------------------------------ */
/* Elections                                                           */
/* ------------------------------------------------------------------ */

const listAllElections = asyncHandler(async (req, res) => {
  const now = new Date();
  const pagination = parsePagination(req.query);
  const { phase, q } = req.query;

  const where = { ...(phase ? phaseWhere(phase, now) : {}) };
  if (q) {
    const term = String(q).trim();
    where.AND = [{ OR: [{ title: { contains: term, mode: "insensitive" } }, { contractAddress: term.toLowerCase() }] }];
  }

  const [total, rows] = await Promise.all([
    prisma.election.count({ where }),
    prisma.election.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
      include: { _count: { select: { candidates: true, registrations: true } } },
    }),
  ]);

  const confirmedVotes = rows.length
    ? await prisma.transaction.groupBy({
        by: ["electionId"],
        where: { electionId: { in: rows.map((r) => r.id) }, txType: "VOTE", status: "CONFIRMED" },
        _count: { _all: true },
      })
    : [];
  const votesByElection = new Map(confirmedVotes.map((v) => [v.electionId, v._count._all]));

  const items = rows.map(({ _count, ...e }) => ({
    ...e,
    phase: getElectionPhase(e, now),
    candidateCount: _count.candidates,
    registrationCount: _count.registrations,
    votesRecorded: votesByElection.get(e.id) || 0, // indexed from chain events; the live tally is on the overview endpoint
  }));

  return ApiResponse.success(res, { items, pagination: buildPagination(pagination, total) });
});

const getElectionOverview = asyncHandler(async (req, res) => {
  const now = new Date();
  const election = await prisma.election.findUnique({
    where: { id: req.params.id },
    include: {
      creator: { select: { walletAddress: true } },
      candidates: { orderBy: { onChainId: "asc" } },
    },
  });
  if (!election) throw new ApiError(404, "Election not found");

  const [chain, registeredDb, transactions, activity, settingsMap] = await Promise.all([
    getChainState(election.contractAddress).then(
      (value) => ({ ok: true, value }),
      (err) => ({ ok: false, error: err.message || "Unable to read chain state" })
    ),
    prisma.voterRegistration.count({ where: { electionId: election.id, status: "APPROVED" } }),
    prisma.transaction.findMany({
      where: { electionId: election.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { user: { select: { walletAddress: true } } },
    }),
    prisma.auditLog.findMany({
      where: { electionId: election.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { actor: { select: { walletAddress: true, name: true, email: true } } },
    }),
    getSettingsMap([election.id]),
  ]);

  const { candidates: dbCandidates, ...electionRow } = election;
  const profileById = new Map(dbCandidates.map((c) => [c.onChainId, c]));

  let candidates;
  let stats;
  if (chain.ok) {
    const state = chain.value;
    const totalVotes = state.totalVotesCast;
    candidates = state.candidates.map((c) => {
      const profile = profileById.get(c.id);
      return {
        onChainId: c.id,
        name: c.name,
        voteCount: c.voteCount,
        percent: percentOf(c.voteCount, totalVotes),
        party: profile?.party ?? null,
        bio: profile?.bio ?? null,
        ipfsPhotoHash: profile?.ipfsPhotoHash ?? c.ipfsHash ?? null,
        profileId: profile?.id ?? null, // null => on-chain candidate without an off-chain profile row
      };
    });
    stats = {
      totalVotes,
      registeredOnChain: state.totalRegistered,
      registeredInDatabase: registeredDb,
      turnoutPercent: percentOf(totalVotes, state.totalRegistered),
      chainState: state.state,
    };
  } else {
    candidates = dbCandidates.map((c) => ({
      onChainId: c.onChainId,
      name: c.name,
      voteCount: null,
      percent: null,
      party: c.party,
      bio: c.bio,
      ipfsPhotoHash: c.ipfsPhotoHash,
      profileId: c.id,
    }));
    stats = { totalVotes: null, registeredOnChain: null, registeredInDatabase: registeredDb, turnoutPercent: null, chainState: null };
  }

  return ApiResponse.success(res, {
    election: { ...electionRow, phase: getElectionPhase(electionRow, now), settings: settingsMap.get(election.id) || EMPTY_SETTINGS },
    candidates,
    stats,
    chain: chain.ok ? { ok: true } : { ok: false, error: chain.error },
    transactions,
    activity,
  });
});

/**
 * Accounts that have verified their voter identity (linked a wallet), so an admin can build a voter list by
 * searching for people instead of collecting raw wallet addresses. Never returns password hashes.
 */
const listVerifiedVoters = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query, { defaultLimit: 10, maxLimit: 50 });
  const q = req.query.q ? String(req.query.q).trim() : "";
  const where = { walletAddress: { not: null }, ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { walletAddress: { contains: q.toLowerCase() } }] } : {}) };

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: pagination.skip, take: pagination.take, select: { id: true, name: true, email: true, walletAddress: true } }),
  ]);
  return ApiResponse.success(res, { items: rows, pagination: buildPagination(pagination, total) });
});

const updateElectionSettings = asyncHandler(async (req, res) => {
  const election = await prisma.election.findUnique({ where: { id: req.params.id } });
  if (!election) throw new ApiError(404, "Election not found");
  if (election.status === "CANCELLED") throw new ApiError(409, "A cancelled election can no longer be edited");

  const category = req.body.category ?? null;
  const rules = req.body.rules ?? null;
  await saveElectionSettings({ electionId: election.id, actorId: req.user.id, category, rules, ipAddress: req.ip });
  return ApiResponse.success(res, { category, rules }, "Election settings saved");
});

const updateElectionMetadata = asyncHandler(async (req, res) => {
  const election = await prisma.election.findUnique({ where: { id: req.params.id } });
  if (!election) throw new ApiError(404, "Election not found");
  if (election.status === "ENDED" || election.status === "CANCELLED") {
    throw new ApiError(409, "Metadata of a finished election can no longer be edited");
  }

  // Only off-chain display fields. The title/description stored in the contract and the
  // start/end times are immutable on-chain, so they are intentionally not editable here.
  const data = {};
  if (req.body.title !== undefined) data.title = req.body.title;
  if (req.body.description !== undefined) data.description = req.body.description;
  if (Object.keys(data).length === 0) throw new ApiError(400, "Provide a title and/or description to update");

  const updated = await prisma.election.update({ where: { id: election.id }, data });
  await prisma.auditLog.create({
    data: {
      electionId: election.id,
      actorId: req.user.id,
      action: "ELECTION_METADATA_UPDATED",
      ipAddress: req.ip,
      metadata: { before: { title: election.title, description: election.description }, after: data },
    },
  });

  return ApiResponse.success(res, updated, "Election updated");
});

/* ------------------------------------------------------------------ */
/* Voters & votes                                                      */
/* ------------------------------------------------------------------ */

const listElectionVoters = asyncHandler(async (req, res) => {
  const election = await prisma.election.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!election) throw new ApiError(404, "Election not found");

  const pagination = parsePagination(req.query, { defaultLimit: 25 });
  const where = { electionId: election.id };
  if (req.query.q) where.walletAddress = { contains: String(req.query.q).toLowerCase() };
  if (req.query.status) where.status = req.query.status;

  const [total, registrations] = await Promise.all([
    prisma.voterRegistration.count({ where }),
    prisma.voterRegistration.findMany({
      where,
      orderBy: { registeredAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
    }),
  ]);

  // "Has voted" is a turnout fact (also public on-chain via hasVoted); the choice is never stored.
  const voteTx = registrations.length
    ? await prisma.transaction.findMany({
        where: { electionId: election.id, txType: "VOTE", userId: { in: registrations.map((r) => r.userId) } },
        select: { userId: true, status: true },
      })
    : [];
  const voteStatusByUser = new Map(voteTx.map((t) => [t.userId, t.status]));

  const items = registrations.map((r) => ({
    id: r.id,
    walletAddress: r.walletAddress,
    status: r.status,
    registeredAt: r.registeredAt,
    voteStatus: voteStatusByUser.get(r.userId) || null, // null | PENDING | CONFIRMED | FAILED
  }));

  return ApiResponse.success(res, { items, pagination: buildPagination(pagination, total) });
});

const listElectionVotes = asyncHandler(async (req, res) => {
  const election = await prisma.election.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!election) throw new ApiError(404, "Election not found");

  const pagination = parsePagination(req.query, { defaultLimit: 25 });
  const where = { electionId: election.id, txType: "VOTE" };

  const [total, rows] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: pagination.skip,
      take: pagination.take,
      include: { user: { select: { walletAddress: true } } },
    }),
  ]);

  const items = rows.map((t) => ({
    id: t.id,
    txHash: t.txHash,
    status: t.status,
    blockNumber: t.blockNumber,
    walletAddress: t.user.walletAddress,
    createdAt: t.createdAt,
  }));

  return ApiResponse.success(res, {
    items,
    pagination: buildPagination(pagination, total),
    note: "Vote choices are never stored off-chain. Only the transaction record is listed here.",
  });
});

const bulkRegisterVoters = asyncHandler(async (req, res) => {
  const election = await prisma.election.findUnique({ where: { id: req.params.id } });
  if (!election) throw new ApiError(404, "Election not found");
  if (election.status !== "DRAFT") {
    // Mirrors the contract, which only accepts voter registration before the election starts.
    throw new ApiError(409, "Voters can only be registered while the election is in DRAFT");
  }

  const wallets = [...new Set(req.body.walletAddresses.map((w) => String(w).toLowerCase()))];
  if (wallets.length > MAX_BULK_VOTERS) throw new ApiError(422, `At most ${MAX_BULK_VOTERS} wallets per request`);

  const result = await prisma.$transaction(async (tx) => {
    await tx.user.createMany({ data: wallets.map((walletAddress) => ({ walletAddress, role: "VOTER" })), skipDuplicates: true });
    const users = await tx.user.findMany({ where: { walletAddress: { in: wallets } }, select: { id: true, walletAddress: true } });

    const created = await tx.voterRegistration.createMany({
      data: users.map((u) => ({ electionId: election.id, userId: u.id, walletAddress: u.walletAddress, status: "APPROVED" })),
      skipDuplicates: true,
    });
    // Anyone already present (e.g. PENDING) becomes APPROVED.
    await tx.voterRegistration.updateMany({
      where: { electionId: election.id, walletAddress: { in: wallets } },
      data: { status: "APPROVED" },
    });
    return created.count;
  });

  await prisma.auditLog.create({
    data: {
      electionId: election.id,
      actorId: req.user.id,
      action: "VOTERS_REGISTERED",
      ipAddress: req.ip,
      metadata: { requested: wallets.length, newlyRegistered: result },
    },
  });

  return ApiResponse.success(res, { requested: wallets.length, newlyRegistered: result }, "Voters registered", 201);
});

/* ------------------------------------------------------------------ */
/* Candidates                                                          */
/* ------------------------------------------------------------------ */

const uploadCandidatePhoto = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, "A photo file (field name: photo) is required");
  const ipfsHash = await uploadToIpfs(req.file.buffer, req.file.originalname);
  return ApiResponse.success(res, { ipfsHash }, "Photo uploaded");
});

/**
 * JSON counterpart of the existing multipart POST /candidates. The wizard needs the photo's
 * IPFS hash *before* the on-chain addCandidate call (so the hash is anchored on-chain), so the
 * photo is uploaded first and the hash is passed here. Upsert keeps wizard retries idempotent.
 */
const registerCandidate = asyncHandler(async (req, res) => {
  const { electionId, onChainId, name, party, bio, ipfsPhotoHash } = req.body;

  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw new ApiError(404, "Election not found");
  if (election.status !== "DRAFT") throw new ApiError(409, "Candidates can only be added before the election is activated");

  const candidate = await prisma.candidate.upsert({
    where: { electionId_onChainId: { electionId, onChainId: Number(onChainId) } },
    update: { name, party, bio, ipfsPhotoHash },
    create: { electionId, onChainId: Number(onChainId), name, party, bio, ipfsPhotoHash },
  });

  await prisma.auditLog.create({
    data: { electionId, actorId: req.user.id, action: "CANDIDATE_ADDED", ipAddress: req.ip, metadata: { onChainId: Number(onChainId), name } },
  });

  return ApiResponse.success(res, candidate, "Candidate saved", 201);
});

const updateCandidateProfile = asyncHandler(async (req, res) => {
  const candidate = await prisma.candidate.findUnique({ where: { id: req.params.id }, include: { election: true } });
  if (!candidate) throw new ApiError(404, "Candidate not found");
  if (candidate.election.status === "ENDED" || candidate.election.status === "CANCELLED") {
    throw new ApiError(409, "Candidates of a finished election can no longer be edited");
  }

  // The name (and on-chain id) live in the contract and cannot change, so only the
  // off-chain profile fields are editable.
  const data = {};
  for (const field of ["party", "bio", "ipfsPhotoHash"]) {
    if (req.body[field] !== undefined) data[field] = req.body[field];
  }
  if (Object.keys(data).length === 0) throw new ApiError(400, "Provide party, bio and/or ipfsPhotoHash to update");

  const updated = await prisma.candidate.update({ where: { id: candidate.id }, data });
  await prisma.auditLog.create({
    data: {
      electionId: candidate.electionId,
      actorId: req.user.id,
      action: "CANDIDATE_UPDATED",
      ipAddress: req.ip,
      metadata: { candidateId: candidate.id, fields: Object.keys(data) },
    },
  });

  return ApiResponse.success(res, updated, "Candidate updated");
});

/* ------------------------------------------------------------------ */
/* Transactions & audit trail                                          */
/* ------------------------------------------------------------------ */

/**
 * Records an admin-submitted transaction (election creation, voter registration, end).
 * The status is taken from the chain via the existing verifyVoteTransaction() service,
 * never from the client.
 */
const recordElectionTransaction = asyncHandler(async (req, res) => {
  const election = await prisma.election.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!election) throw new ApiError(404, "Election not found");

  const { txHash, txType } = req.body;
  const onChain = await verifyVoteTransaction(txHash);
  const status = !onChain.found ? "PENDING" : onChain.status === "SUCCESS" ? "CONFIRMED" : "FAILED";
  const blockNumber = onChain.found ? onChain.blockNumber : null;

  const tx = await prisma.transaction.upsert({
    where: { txHash },
    update: { status, blockNumber },
    create: { electionId: election.id, userId: req.user.id, txHash, txType, status, blockNumber },
  });

  return ApiResponse.success(res, tx, "Transaction recorded", 201);
});

const recordElectionEvent = asyncHandler(async (req, res) => {
  const election = await prisma.election.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!election) throw new ApiError(404, "Election not found");

  const { action, txHash } = req.body;
  const entry = await prisma.auditLog.create({
    data: { electionId: election.id, actorId: req.user.id, action, ipAddress: req.ip, metadata: txHash ? { txHash } : undefined },
  });
  return ApiResponse.success(res, entry, "Event recorded", 201);
});

module.exports = {
  listVerifiedVoters,
  updateElectionSettings,
  getDashboardStats,
  listAllElections,
  getElectionOverview,
  updateElectionMetadata,
  listElectionVoters,
  listElectionVotes,
  bulkRegisterVoters,
  uploadCandidatePhoto,
  registerCandidate,
  updateCandidateProfile,
  recordElectionTransaction,
  recordElectionEvent,
};
