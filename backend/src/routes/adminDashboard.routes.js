const router = require("express").Router();
const multer = require("multer");
const { body, param, query } = require("express-validator");
const validate = require("../middleware/validate");
const { authenticate, requireRole } = require("../middleware/auth.middleware");
const { ApiError } = require("../utils/apiResponse");
const { PHASES } = require("../utils/electionPhase");
const ctrl = require("../controllers/adminDashboard.controller");
const { CATEGORIES, MAX_RULES_LENGTH } = require("../services/electionSettings.service");

// Mounted at /api/admin, next to the existing admin.routes.js. The guards are repeated here so these
// routes stay protected even if the mount order in app.js ever changes.
router.use(authenticate, requireRole("ADMIN"));

const idParam = param("id").isUUID().withMessage("id must be a UUID");
const paginationQuery = [query("page").optional().isInt({ min: 1 }), query("limit").optional().isInt({ min: 1, max: 100 })];

/* ---- file upload (candidate photos) ---- */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.mimetype)) return cb(new ApiError(400, "Only JPEG, PNG or WEBP images are allowed"));
    cb(null, true);
  },
});
const uploadPhoto = (req, res, next) =>
  upload.single("photo")(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      return next(new ApiError(err.code === "LIMIT_FILE_SIZE" ? 413 : 400, err.code === "LIMIT_FILE_SIZE" ? "Photo must be 5MB or smaller" : err.message));
    }
    return next(err);
  });

/* ---- dashboard ---- */
router.get("/dashboard/stats", ctrl.getDashboardStats);

/* ---- elections ---- */
router.get(
  "/elections",
  [query("phase").optional().isIn(PHASES), query("q").optional().isString().trim().isLength({ max: 100 }), ...paginationQuery],
  validate,
  ctrl.listAllElections
);
router.get("/elections/:id/overview", [idParam], validate, ctrl.getElectionOverview);
router.patch(
  "/elections/:id",
  [
    idParam,
    body("title").optional().isString().trim().isLength({ min: 3, max: 150 }),
    body("description").optional().isString().trim().isLength({ min: 10, max: 2000 }),
  ],
  validate,
  ctrl.updateElectionMetadata
);

router.put(
  "/elections/:id/settings",
  [
    idParam,
    body("category").optional({ nullable: true }).isString().isIn(CATEGORIES).withMessage("Unknown category"),
    body("rules").optional({ nullable: true }).isString().trim().isLength({ max: MAX_RULES_LENGTH }),
  ],
  validate,
  ctrl.updateElectionSettings
);

/* ---- people who verified their identity (for building voter lists) ---- */
router.get("/verified-voters", [query("q").optional().isString().trim().isLength({ max: 100 }), ...paginationQuery], validate, ctrl.listVerifiedVoters);

/* ---- voters & votes ---- */
router.get(
  "/elections/:id/voters",
  [idParam, query("status").optional().isIn(["PENDING", "APPROVED", "REJECTED"]), query("q").optional().isString().trim().isLength({ max: 42 }), ...paginationQuery],
  validate,
  ctrl.listElectionVoters
);
router.get("/elections/:id/votes", [idParam, ...paginationQuery], validate, ctrl.listElectionVotes);
router.post(
  "/elections/:id/voters/bulk",
  [idParam, body("walletAddresses").isArray({ min: 1, max: 500 }), body("walletAddresses.*").isEthereumAddress().withMessage("Invalid wallet address")],
  validate,
  ctrl.bulkRegisterVoters
);

/* ---- transactions & audit ---- */
router.post(
  "/elections/:id/transactions",
  [idParam, body("txHash").isString().matches(/^0x[a-fA-F0-9]{64}$/), body("txType").isIn(["CREATE_ELECTION", "REGISTER", "END_ELECTION"])],
  validate,
  ctrl.recordElectionTransaction
);
router.post(
  "/elections/:id/events",
  [
    idParam,
    body("action").isIn(["ELECTION_STARTED_ONCHAIN", "ELECTION_PAUSED", "ELECTION_RESUMED"]),
    body("txHash").optional().isString().matches(/^0x[a-fA-F0-9]{64}$/),
  ],
  validate,
  ctrl.recordElectionEvent
);

/* ---- candidates ---- */
const ipfsUri = body("ipfsPhotoHash").optional({ nullable: true }).isString().matches(/^ipfs:\/\/[A-Za-z0-9]{10,}/).withMessage("ipfsPhotoHash must be an ipfs:// URI");

router.post("/candidates/upload", uploadPhoto, ctrl.uploadCandidatePhoto);
router.post(
  "/candidates",
  [
    body("electionId").isUUID(),
    body("onChainId").isInt({ min: 0 }),
    body("name").isString().trim().isLength({ min: 2, max: 100 }),
    body("party").optional({ nullable: true }).isString().trim().isLength({ max: 100 }),
    body("bio").optional({ nullable: true }).isString().trim().isLength({ max: 1000 }),
    ipfsUri,
  ],
  validate,
  ctrl.registerCandidate
);
router.patch(
  "/candidates/:id",
  [
    idParam,
    body("party").optional({ nullable: true }).isString().trim().isLength({ max: 100 }),
    body("bio").optional({ nullable: true }).isString().trim().isLength({ max: 1000 }),
    ipfsUri,
  ],
  validate,
  ctrl.updateCandidateProfile
);

module.exports = router;
