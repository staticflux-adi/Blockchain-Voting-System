const router = require("express").Router();
const { body, query } = require("express-validator");
const validate = require("../middleware/validate");
const { authenticate } = require("../middleware/auth.middleware");
const { authLimiter } = require("../middleware/rateLimiter");
const c = require("../controllers/auth.controller");

/* ---- wallet-signature login (original, unchanged) ---- */
router.get("/nonce", authLimiter, c.getNonce);
router.post(
  "/verify",
  authLimiter,
  [body("walletAddress").isEthereumAddress(), body("signature").isString().notEmpty()],
  validate,
  c.verifySignature
);

/* ---- email + password ---- */
// bcrypt only reads the first 72 bytes, so longer passwords are rejected instead of silently truncated.
const passwordRule = (field) =>
  body(field)
    .isString()
    .isLength({ min: 8, max: 72 })
    .withMessage("Password must be 8 to 72 characters")
    .matches(/[A-Za-z]/)
    .withMessage("Password must contain a letter")
    .matches(/\d/)
    .withMessage("Password must contain a number");

router.post(
  "/register",
  authLimiter,
  [
    body("name").isString().trim().isLength({ min: 2, max: 80 }).withMessage("Name must be 2 to 80 characters"),
    body("email").isEmail().withMessage("Enter a valid email address").isLength({ max: 254 }),
    passwordRule("password"),
  ],
  validate,
  c.register
);
router.post(
  "/login",
  authLimiter,
  [body("email").isEmail().withMessage("Enter a valid email address"), body("password").isString().isLength({ min: 1, max: 72 })],
  validate,
  c.login
);

/* ---- signed in ---- */
router.get("/me", authenticate, c.me);
router.patch("/profile", authenticate, [body("name").isString().trim().isLength({ min: 2, max: 80 }).withMessage("Name must be 2 to 80 characters")], validate, c.updateProfile);
router.post(
  "/change-password",
  authenticate,
  authLimiter,
  [body("currentPassword").isString().notEmpty(), passwordRule("newPassword")],
  validate,
  c.changePassword
);

/* ---- one-time wallet linking ---- */
router.get("/wallet/nonce", authenticate, [query("walletAddress").isEthereumAddress()], validate, c.getLinkNonce);
router.post(
  "/wallet/link",
  authenticate,
  authLimiter,
  [body("walletAddress").isEthereumAddress(), body("signature").isString().notEmpty()],
  validate,
  c.linkWallet
);
router.delete("/wallet", authenticate, c.unlinkWallet);

module.exports = router;
