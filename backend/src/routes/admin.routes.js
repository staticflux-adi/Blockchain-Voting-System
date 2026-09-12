const router = require("express").Router();
const { authenticate, requireRole } = require("../middleware/auth.middleware");
const { asyncHandler, ApiResponse, ApiError } = require("../utils/apiResponse");
const prisma = require("../config/db");
const { getElectionOnChainState } = require("../services/blockchain.service");
const { Parser } = require("json2csv");

router.use(authenticate, requireRole("ADMIN"));

// List pending voter registrations for an election
router.get(
  "/elections/:id/registrations",
  asyncHandler(async (req, res) => {
    const registrations = await prisma.voterRegistration.findMany({
      where: { electionId: req.params.id },
      include: { user: { select: { walletAddress: true, email: true } } },
    });
    return ApiResponse.success(res, registrations);
  })
);

router.patch(
  "/registrations/:id",
  asyncHandler(async (req, res) => {
    const { status } = req.body; // APPROVED | REJECTED
    if (!["APPROVED", "REJECTED"].includes(status)) {
      throw new ApiError(400, "status must be APPROVED or REJECTED");
    }
    const reg = await prisma.voterRegistration.update({
      where: { id: req.params.id },
      data: { status },
    });
    return ApiResponse.success(res, reg);
  })
);

// Export final results as CSV (admin-only, downloadable)
router.get(
  "/elections/:id/export",
  asyncHandler(async (req, res) => {
    const election = await prisma.election.findUnique({ where: { id: req.params.id } });
    if (!election) throw new ApiError(404, "Election not found");

    const onChain = await getElectionOnChainState(election.contractAddress);
    const parser = new Parser({ fields: ["id", "name", "voteCount"] });
    const csv = parser.parse(onChain.candidates);

    res.header("Content-Type", "text/csv");
    res.attachment(`${election.title.replace(/\s+/g, "_")}_results.csv`);
    return res.send(csv);
  })
);

module.exports = router;
