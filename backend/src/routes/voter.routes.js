const router = require("express").Router();
const { param, query } = require("express-validator");
const validate = require("../middleware/validate");
const { authenticate } = require("../middleware/auth.middleware");
const { PHASES } = require("../utils/electionPhase");
const ctrl = require("../controllers/voter.controller");

// Results are public, like the existing /analytics/election/:id: anyone can audit an election.
router.get("/elections/:id/results", [param("id").isUUID()], validate, ctrl.getElectionResults);

// Everything below is personalised (registration + vote status), so it needs a signed-in account.
router.get("/dashboard", authenticate, ctrl.getVoterDashboard);
router.get("/elections/:id", authenticate, [param("id").isUUID()], validate, ctrl.getVoterElection);
router.get(
  "/elections",
  authenticate,
  [
    query("phase").optional().isIn([...PHASES.filter((p) => p !== "draft"), "all"]),
    query("page").optional().isInt({ min: 1 }),
    query("limit").optional().isInt({ min: 1, max: 50 }),
  ],
  validate,
  ctrl.listVoterElections
);

module.exports = router;
