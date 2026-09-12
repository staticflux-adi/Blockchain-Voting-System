const prisma = require("../config/db");
const { ApiResponse, ApiError, asyncHandler } = require("../utils/apiResponse");
const { uploadToIpfs } = require("../services/ipfs.service");

/// Admin uploads a candidate photo (multer memory storage) → pinned to IPFS
/// → CID stored in Postgres. The candidate's on-chain registration (addCandidate
/// on the Election contract) happens client-side via the admin's wallet;
/// this endpoint just persists the resulting onChainId + metadata mirror.
const addCandidate = asyncHandler(async (req, res) => {
  const { electionId, name, party, bio, onChainId } = req.body;

  let ipfsPhotoHash = null;
  if (req.file) {
    ipfsPhotoHash = await uploadToIpfs(req.file.buffer, req.file.originalname);
  }

  const candidate = await prisma.candidate.create({
    data: {
      electionId,
      onChainId: Number(onChainId),
      name,
      party,
      bio,
      ipfsPhotoHash,
    },
  });

  return ApiResponse.success(res, candidate, "Candidate added", 201);
});

const listCandidates = asyncHandler(async (req, res) => {
  const candidates = await prisma.candidate.findMany({
    where: { electionId: req.params.electionId },
    orderBy: { onChainId: "asc" },
  });
  return ApiResponse.success(res, candidates);
});

const getCandidate = asyncHandler(async (req, res) => {
  const candidate = await prisma.candidate.findUnique({ where: { id: req.params.id } });
  if (!candidate) throw new ApiError(404, "Candidate not found");
  return ApiResponse.success(res, candidate);
});

module.exports = { addCandidate, listCandidates, getCandidate };
