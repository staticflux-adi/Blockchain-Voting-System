const prisma = require("../config/db");
const { ApiResponse, ApiError, asyncHandler } = require("../utils/apiResponse");
const { getElectionOnChainState } = require("../services/blockchain.service");

const getElectionAnalytics = asyncHandler(async (req, res) => {
  const election = await prisma.election.findUnique({ where: { id: req.params.id } });
  if (!election) throw new ApiError(404, "Election not found");

  const onChain = await getElectionOnChainState(election.contractAddress);
  const totalRegisteredOffChain = await prisma.voterRegistration.count({
    where: { electionId: election.id, status: "APPROVED" },
  });

  const turnoutPercentage =
    onChain.totalRegistered > 0
      ? Number(((onChain.totalVotesCast / onChain.totalRegistered) * 100).toFixed(2))
      : 0;

  const candidateRankings = [...onChain.candidates].sort((a, b) => b.voteCount - a.voteCount);

  return ApiResponse.success(res, {
    totalVotes: onChain.totalVotesCast,
    totalRegistered: onChain.totalRegistered,
    totalRegisteredOffChain,
    turnoutPercentage,
    candidateRankings,
    electionState: onChain.state,
  });
});

const getAdminDashboardSummary = asyncHandler(async (req, res) => {
  const [activeElections, totalVoters, recentActivity] = await Promise.all([
    prisma.election.count({ where: { status: "ACTIVE" } }),
    prisma.user.count({ where: { role: "VOTER" } }),
    prisma.auditLog.findMany({
      take: 20,
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { walletAddress: true } }, election: { select: { title: true } } },
    }),
  ]);

  // Aggregate votes cast across all elections (on-chain reads, batched)
  const elections = await prisma.election.findMany({ where: { status: { in: ["ACTIVE", "ENDED"] } } });
  let totalVotesCast = 0;
  for (const e of elections) {
    try {
      const state = await getElectionOnChainState(e.contractAddress);
      totalVotesCast += state.totalVotesCast;
    } catch {
      // skip on RPC failure — dashboard degrades gracefully
    }
  }

  return ApiResponse.success(res, {
    activeElections,
    totalVoters,
    totalVotesCast,
    recentActivity,
  });
});

module.exports = { getElectionAnalytics, getAdminDashboardSummary };
