const router = require("express").Router();
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const { authenticate, requireRole } = require("../middleware/auth.middleware");
const ctrl = require("../controllers/election.controller");

router.get("/", listElections_guard, ctrl.listElections);
router.get("/:id", ctrl.getElection);

router.post(
  "/",
  authenticate,
  requireRole("ADMIN"),
  [
    body("title").isString().trim().isLength({ min: 3, max: 150 }),
    body("description").isString().trim().isLength({ min: 10, max: 2000 }),
    body("contractAddress").isEthereumAddress(),
    body("startTime").isISO8601(),
    body("endTime").isISO8601(),
  ],
  validate,
  ctrl.createElection
);

router.patch("/:id/activate", authenticate, requireRole("ADMIN"), ctrl.activateElection);
router.patch("/:id/end", authenticate, requireRole("ADMIN"), ctrl.endElection);

router.post(
  "/:id/voters",
  authenticate,
  requireRole("ADMIN"),
  [body("walletAddress").isEthereumAddress()],
  validate,
  ctrl.registerVoterRecord
);

// no-op passthrough (public listing needs no auth) kept explicit for readability
function listElections_guard(req, res, next) {
  next();
}

module.exports = router;
