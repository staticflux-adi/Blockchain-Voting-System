const router = require("express").Router();
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const { authenticate } = require("../middleware/auth.middleware");
const { getNonce, verifySignature, me } = require("../controllers/auth.controller");

router.get("/nonce", getNonce);

router.post(
  "/verify",
  [body("walletAddress").isEthereumAddress(), body("signature").isString().notEmpty()],
  validate,
  verifySignature
);

router.get("/me", authenticate, me);

module.exports = router;
