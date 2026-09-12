const router = require("express").Router();
const { authenticate, requireRole } = require("../middleware/auth.middleware");
const ctrl = require("../controllers/analytics.controller");

router.get("/election/:id", ctrl.getElectionAnalytics); // public — results are meant to be transparent
router.get("/admin/summary", authenticate, requireRole("ADMIN"), ctrl.getAdminDashboardSummary);

module.exports = router;
