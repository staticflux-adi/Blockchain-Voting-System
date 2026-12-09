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

  // Voting is signed by the wallet linked to this account. If the transaction is already visible on-chain, make
  // sure it really came from that wallet and went to this election; otherwise anyone could file someone else's hash.
  if (!req.user.walletAddress) throw new ApiError(403, "Link your wallet in Settings before voting");
  const onChain = await verifyVoteTransaction(txHash).catch(() => ({ found: false })); // RPC hiccup: the indexer will reconcile
  if (onChain.found) {
    const fromOk = String(onChain.from).toLowerCase() === req.user.walletAddress.toLowerCase();
    const toOk = String(onChain.to).toLowerCase() === election.contractAddress.toLowerCase();
    if (!fromOk || !toOk) throw new ApiError(400, "This transaction does not belong to your account or this election");
  }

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
