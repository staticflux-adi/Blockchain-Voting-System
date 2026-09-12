const router = require("express").Router();
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const { authenticate } = require("../middleware/auth.middleware");
const { voteLimiter } = require("../middleware/rateLimiter");
const ctrl = require("../controllers/vote.controller");

router.post(
  "/record",
  authenticate,
  voteLimiter,
  [body("electionId").isUUID(), body("txHash").isString().isLength({ min: 66, max: 66 })],
  validate,
  ctrl.recordVoteTransaction
);

router.get("/verify/:txHash", ctrl.verifyVote); // public — verification needs no auth
router.get("/eligibility", authenticate, ctrl.checkEligibility);
router.get("/history", authenticate, ctrl.getMyVotingHistory);

module.exports = router;
