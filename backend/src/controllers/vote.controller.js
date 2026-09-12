const prisma = require("../config/db");
const { ApiResponse, ApiError, asyncHandler } = require("../utils/apiResponse");
const { verifyVoteTransaction, isWalletEligible } = require("../services/blockchain.service");

/**
 * Called by the frontend immediately after MetaMask returns a tx hash for a
 * submitted vote() call, so the UI has instant "pending" history even before
 * the event indexer picks up the confirmed event. Deliberately takes NO
 * candidateId parameter — the backend must never know or store the choice.
 */
const recordVoteTransaction = asyncHandler(async (req, res) => {
  const { electionId, txHash } = req.body;

  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw new ApiError(404, "Election not found");

  const tx = await prisma.transaction.create({
    data: {
      electionId,
      userId: req.user.id,
      txHash,
      txType: "VOTE",
      status: "PENDING",
    },
  });

  return ApiResponse.success(res, tx, "Vote transaction recorded", 201);
});

/// Anyone (no auth required) can verify a vote transaction independently —
/// this is the "verify without revealing identity" feature: it confirms a
/// tx was mined and targeted the election contract, without exposing who
/// the wallet voted for (that's never stored off-chain in the first place).
const verifyVote = asyncHandler(async (req, res) => {
  const { txHash } = req.params;
  const onChainResult = await verifyVoteTransaction(txHash);

  if (!onChainResult.found) {
    return ApiResponse.success(res, { verified: false }, "Transaction not found on-chain");
  }

  return ApiResponse.success(res, { verified: onChainResult.status === "SUCCESS", ...onChainResult });
});

const checkEligibility = asyncHandler(async (req, res) => {
  const { electionId, walletAddress } = req.query;
  const election = await prisma.election.findUnique({ where: { id: electionId } });
  if (!election) throw new ApiError(404, "Election not found");

  const eligible = await isWalletEligible(election.contractAddress, walletAddress);
  return ApiResponse.success(res, { eligible });
});

const getMyVotingHistory = asyncHandler(async (req, res) => {
  const history = await prisma.transaction.findMany({
    where: { userId: req.user.id, txType: "VOTE" },
    include: { election: { select: { id: true, title: true, contractAddress: true } } },
    orderBy: { createdAt: "desc" },
  });
  return ApiResponse.success(res, history);
});

module.exports = { recordVoteTransaction, verifyVote, checkEligibility, getMyVotingHistory };
