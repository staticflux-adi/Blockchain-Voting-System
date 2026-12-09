const prisma = require("../config/db");
const { ApiResponse, ApiError, asyncHandler } = require("../utils/apiResponse");
const { getChainState, percentOf } = require("../services/electionStats.service");
const { getElectionPhase, phaseWhere } = require("../utils/electionPhase");
const { parsePagination, buildPagination } = require("../utils/pagination");
const { getSettingsMap, EMPTY_SETTINGS } = require("../services/electionSettings.service");

// Drafts are still being configured by the admin and are never shown to voters.
const VISIBLE = { status: { not: "DRAFT" } };

const toVoterElection = (e, now, registeredIds, voteStatusById, settingsById = new Map()) => {
  const phase = getElectionPhase(e, now);
  const registered = registeredIds.has(e.id);
  const voteStatus = voteStatusById.get(e.id) || null; // null | PENDING | CONFIRMED | FAILED
  const voted = voteStatus === "PENDING" || voteStatus === "CONFIRMED";
  return {
    id: e.id,
    title: e.title,
    description: e.description,
    contractAddress: e.contractAddress,
    startTime: e.startTime,
    endTime: e.endTime,
    phase,
    candidateCount: e._count?.candidates ?? 0,
    registered,
    voteStatus,
    voted,
    // Convenience flag only. The contract still enforces eligibility and one vote per wallet.
    canVote: phase === "active" && registered && !voted,
    category: (settingsById.get(e.id) || EMPTY_SETTINGS).category,
    rules: (settingsById.get(e.id) || EMPTY_SETTINGS).rules,
  };
};

/** Registration + vote status of one user across a set of elections (2 queries, no N+1). */
async function loadUserContext(userId, electionIds) {
  if (electionIds.length === 0) return { registeredIds: new Set(), voteStatusById: new Map() };
  const [registrations, votes] = await Promise.all([
    prisma.voterRegistration.findMany({
      where: { userId, status: "APPROVED", electionId: { in: electionIds } },
      select: { electionId: true },
    }),
    prisma.transaction.findMany({
      where: { userId, txType: "VOTE", status: { not: "FAILED" }, electionId: { in: electionIds } },
      select: { electionId: true, status: true },
    }),
  ]);
  return {
    registeredIds: new Set(registrations.map((r) => r.electionId)),
    voteStatusById: new Map(votes.map((v) => [v.electionId, v.status])),
  };
}

const getVoterDashboard = asyncHandler(async (req, res) => {
  const now = new Date();
  const userId = req.user.id;

  const [active, upcoming, completed, myRegistrations, myVotes, recentVotes, activeElections] = await Promise.all([
    prisma.election.count({ where: phaseWhere("active", now) }),
    prisma.election.count({ where: phaseWhere("upcoming", now) }),
    prisma.election.count({ where: phaseWhere("completed", now) }),
    prisma.voterRegistration.count({ where: { userId, status: "APPROVED" } }),
    prisma.transaction.count({ where: { userId, txType: "VOTE", status: { not: "FAILED" } } }),
    prisma.transaction.findMany({
      where: { userId, txType: "VOTE" },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { election: { select: { id: true, title: true, contractAddress: true } } },
    }),
    prisma.election.findMany({
      where: phaseWhere("active", now),
      orderBy: { endTime: "asc" },
      take: 20,
      include: { _count: { select: { candidates: true } } },
    }),
  ]);

  const [ctx, settings] = await Promise.all([loadUserContext(userId, activeElections.map((e) => e.id)), getSettingsMap(activeElections.map((e) => e.id))]);
  const awaitingMyVote = activeElections
    .map((e) => toVoterElection(e, now, ctx.registeredIds, ctx.voteStatusById, settings))
    .filter((e) => e.canVote)
    .slice(0, 5);

  return ApiResponse.success(res, {
    counts: { active, upcoming, completed, myRegistrations, myVotes },
    awaitingMyVote,
    recentVotes,
  });
});

const listVoterElections = asyncHandler(async (req, res) => {
  const now = new Date();
  const pagination = parsePagination(req.query, { defaultLimit: 12, maxLimit: 50 });
  const { phase } = req.query;

  const where = phase && phase !== "all" ? phaseWhere(phase, now) : VISIBLE;
  const [total, rows] = await Promise.all([
    prisma.election.count({ where }),
    prisma.election.findMany({
      where,
      // Soonest-ending first for open elections, most recent first otherwise.
      orderBy: phase === "active" || phase === "upcoming" ? { endTime: "asc" } : { startTime: "desc" },
      skip: pagination.skip,
      take: pagination.take,
      include: { _count: { select: { candidates: true } } },
    }),
  ]);

  const [ctx, settings] = await Promise.all([loadUserContext(req.user.id, rows.map((e) => e.id)), getSettingsMap(rows.map((e) => e.id))]);
  const items = rows.map((e) => toVoterElection(e, now, ctx.registeredIds, ctx.voteStatusById, settings));

  return ApiResponse.success(res, { items, pagination: buildPagination(pagination, total) });
});

/**
 * One election as the voter sees it: status for this person + the ballot (candidates and profiles).
 * Deliberately has NO vote counts, so a running tally cannot influence anyone before the results are published.
 */
const getVoterElection = asyncHandler(async (req, res) => {
  const now = new Date();
  const election = await prisma.election.findUnique({
    where: { id: req.params.id },
    include: { candidates: { orderBy: { onChainId: "asc" } }, _count: { select: { candidates: true } } },
  });
  if (!election || election.status === "DRAFT") throw new ApiError(404, "Election not found");

  const [ctx, settings] = await Promise.all([loadUserContext(req.user.id, [election.id]), getSettingsMap([election.id])]);
  const summary = toVoterElection(election, now, ctx.registeredIds, ctx.voteStatusById, settings);

  let candidates = election.candidates.map((c) => ({
    onChainId: c.onChainId,
    name: c.name,
    party: c.party,
    bio: c.bio,
    ipfsPhotoHash: c.ipfsPhotoHash,
  }));
  if (candidates.length === 0) {
    // Profiles missing in the database (e.g. a deployment that stopped half-way): fall back to the on-chain names.
    try {
      const state = await getChainState(election.contractAddress);
      candidates = state.candidates.map((c) => ({ onChainId: c.id, name: c.name, party: null, bio: null, ipfsPhotoHash: c.ipfsHash || null }));
    } catch {
      /* the page shows an empty ballot message */
    }
  }

  return ApiResponse.success(res, { ...summary, candidates });
});

const getElectionResults = asyncHandler(async (req, res) => {
  const now = new Date();
  const election = await prisma.election.findUnique({
    where: { id: req.params.id },
    include: { candidates: true },
  });
  if (!election || election.status === "DRAFT") throw new ApiError(404, "Election not found");

  const phase = getElectionPhase(election, now);
  const base = {
    election: {
      id: election.id,
      title: election.title,
      description: election.description,
      contractAddress: election.contractAddress,
      startTime: election.startTime,
      endTime: election.endTime,
      phase,
    },
  };

  // Results are published once voting is over so that a running tally cannot influence voters.
  if (phase !== "completed") {
    return ApiResponse.success(res, { ...base, resultsAvailable: false, message: "Results are published after the election ends." });
  }

  let state;
  try {
    state = await getChainState(election.contractAddress);
  } catch (err) {
    throw new ApiError(502, "Could not read the final tally from the blockchain right now. Please try again shortly.");
  }

  const profileById = new Map(election.candidates.map((c) => [c.onChainId, c]));
  const totalVotes = state.totalVotesCast;
  const ranked = state.candidates
    .map((c) => {
      const profile = profileById.get(c.id);
      return {
        onChainId: c.id,
        name: c.name,
        voteCount: c.voteCount,
        percent: percentOf(c.voteCount, totalVotes),
        party: profile?.party ?? null,
        ipfsPhotoHash: profile?.ipfsPhotoHash ?? c.ipfsHash ?? null,
      };
    })
    .sort((a, b) => b.voteCount - a.voteCount);

  const topVotes = ranked.length ? ranked[0].voteCount : 0;
  const leaders = topVotes > 0 ? ranked.filter((c) => c.voteCount === topVotes) : [];

  return ApiResponse.success(res, {
    ...base,
    resultsAvailable: true,
    totals: {
      votes: totalVotes,
      registered: state.totalRegistered,
      turnoutPercent: percentOf(totalVotes, state.totalRegistered),
    },
    candidates: ranked,
    winner: leaders.length === 1 ? leaders[0] : null,
    tied: leaders.length > 1,
    tiedCandidates: leaders.length > 1 ? leaders : [],
    source: "blockchain",
  });
});

module.exports = { getVoterDashboard, listVoterElections, getVoterElection, getElectionResults };
