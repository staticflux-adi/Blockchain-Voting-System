const router = require("express").Router();
const multer = require("multer");
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const { authenticate, requireRole } = require("../middleware/auth.middleware");
const ctrl = require("../controllers/candidate.controller");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error("Only JPEG, PNG, or WEBP images are allowed"));
    }
    cb(null, true);
  },
});

router.get("/election/:electionId", ctrl.listCandidates);
router.get("/:id", ctrl.getCandidate);

router.post(
  "/",
  authenticate,
  requireRole("ADMIN"),
  upload.single("photo"),
  [
    body("electionId").isUUID(),
    body("name").isString().trim().isLength({ min: 2, max: 100 }),
    body("onChainId").isInt({ min: 0 }),
  ],
  validate,
  ctrl.addCandidate
);

module.exports = router;
