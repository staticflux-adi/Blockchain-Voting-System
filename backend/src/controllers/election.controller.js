const prisma = require("../config/db");
const { ApiResponse, ApiError, asyncHandler } = require("../utils/apiResponse");
const { getElectionOnChainState } = require("../services/blockchain.service");

/// Admin creates the OFF-CHAIN metadata record. The actual on-chain deployment
/// (factory.createElection) is signed and submitted by the admin's own wallet
/// from the frontend — the backend never holds admin private keys. Once the
/// frontend has a confirmed contract address, it calls this endpoint to
/// register the metadata + IPFS manifest hash.
const createElection = asyncHandler(async (req, res) => {
  const { title, description, contractAddress, startTime, endTime, ipfsManifestHash } = req.body;

  const election = await prisma.election.create({
    data: {
      createdBy: req.user.id,
      title,
      description,
      contractAddress: contractAddress.toLowerCase(),
      ipfsManifestHash,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      status: "DRAFT",
    },
  });

  await prisma.auditLog.create({
    data: {
      electionId: election.id,
      actorId: req.user.id,
      action: "ELECTION_CREATED",
      metadata: { contractAddress },
      ipAddress: req.ip,
    },
  });

  return ApiResponse.success(res, election, "Election metadata recorded", 201);
});

const listElections = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const elections = await prisma.election.findMany({
    where: status ? { status } : undefined,
    include: { candidates: true, _count: { select: { registrations: true } } },
    orderBy: { createdAt: "desc" },
  });
  return ApiResponse.success(res, elections);
});

const getElection = asyncHandler(async (req, res) => {
  const election = await prisma.election.findUnique({
    where: { id: req.params.id },
    include: { candidates: true },
  });
  if (!election) throw new ApiError(404, "Election not found");

  // Merge live on-chain vote counts so the UI never shows stale tallies.
  let onChain = null;
  try {
    onChain = await getElectionOnChainState(election.contractAddress);
  } catch (err) {
    // Chain read failed (RPC hiccup) — fall back to cached metadata only.
  }

  return ApiResponse.success(res, { ...election, onChain });
});

const activateElection = asyncHandler(async (req, res) => {
  const election = await prisma.election.update({
    where: { id: req.params.id },
    data: { status: "ACTIVE" },
  });
  await prisma.auditLog.create({
    data: { electionId: election.id, actorId: req.user.id, action: "ELECTION_ACTIVATED", ipAddress: req.ip },
  });
  return ApiResponse.success(res, election, "Election activated");
});

const endElection = asyncHandler(async (req, res) => {
  const election = await prisma.election.update({
    where: { id: req.params.id },
    data: { status: "ENDED" },
  });
  await prisma.auditLog.create({
    data: { electionId: election.id, actorId: req.user.id, action: "ELECTION_ENDED", ipAddress: req.ip },
  });
  return ApiResponse.success(res, election, "Election ended");
});

const registerVoterRecord = asyncHandler(async (req, res) => {
  const { walletAddress } = req.body;
  const election = await prisma.election.findUnique({ where: { id: req.params.id } });
  if (!election) throw new ApiError(404, "Election not found");

  const user = await prisma.user.upsert({
    where: { walletAddress: walletAddress.toLowerCase() },
    update: {},
    create: { walletAddress: walletAddress.toLowerCase(), role: "VOTER" },
  });

  const registration = await prisma.voterRegistration.upsert({
    where: { electionId_walletAddress: { electionId: election.id, walletAddress: walletAddress.toLowerCase() } },
    update: { status: "APPROVED" },
    create: {
      electionId: election.id,
      userId: user.id,
      walletAddress: walletAddress.toLowerCase(),
      status: "APPROVED",
    },
  });

  return ApiResponse.success(res, registration, "Voter registered", 201);
});

module.exports = {
  createElection,
  listElections,
  getElection,
  activateElection,
  endElection,
  registerVoterRecord,
};
