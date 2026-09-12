const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { ethers } = require("ethers");
const prisma = require("../config/db");
const { ApiResponse, ApiError, asyncHandler } = require("../utils/apiResponse");

// In production, back this with Redis (short TTL) instead of memory.
const nonceStore = new Map();

/**
 * STEP 1 — Client requests a one-time nonce for a wallet address.
 * The nonce is embedded in a human-readable message the wallet signs,
 * preventing replay attacks (each login attempt requires a fresh signature).
 */
const getNonce = asyncHandler(async (req, res) => {
  const { walletAddress } = req.query;
  if (!walletAddress || !ethers.isAddress(walletAddress)) {
    throw new ApiError(400, "Valid walletAddress query param is required");
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  nonceStore.set(walletAddress.toLowerCase(), { nonce, expiresAt: Date.now() + 5 * 60 * 1000 });

  const message =
    `Welcome to ChainVote!\n\n` +
    `Sign this message to verify wallet ownership. This request will not ` +
    `trigger a blockchain transaction or cost any gas.\n\n` +
    `Wallet: ${walletAddress}\nNonce: ${nonce}`;

  return ApiResponse.success(res, { message, nonce });
});

/**
 * STEP 2 — Client submits { walletAddress, signature }. Backend recovers the
 * signer from the signature and compares against the claimed wallet address.
 * On success: upsert user, issue a JWT.
 */
const verifySignature = asyncHandler(async (req, res) => {
  const { walletAddress, signature } = req.body;
  if (!walletAddress || !signature) {
    throw new ApiError(400, "walletAddress and signature are required");
  }

  const record = nonceStore.get(walletAddress.toLowerCase());
  if (!record || record.expiresAt < Date.now()) {
    throw new ApiError(401, "Nonce expired or not found — request a new one");
  }

  const message =
    `Welcome to ChainVote!\n\n` +
    `Sign this message to verify wallet ownership. This request will not ` +
    `trigger a blockchain transaction or cost any gas.\n\n` +
    `Wallet: ${walletAddress}\nNonce: ${record.nonce}`;

  let recoveredAddress;
  try {
    recoveredAddress = ethers.verifyMessage(message, signature);
  } catch {
    throw new ApiError(401, "Invalid signature");
  }

  if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
    throw new ApiError(401, "Signature does not match claimed wallet address");
  }

  // Nonce is single-use — burn it immediately to prevent replay.
  nonceStore.delete(walletAddress.toLowerCase());

  const user = await prisma.user.upsert({
    where: { walletAddress: walletAddress.toLowerCase() },
    update: {},
    create: { walletAddress: walletAddress.toLowerCase(), role: "VOTER" },
  });

  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: "WALLET_LOGIN",
      ipAddress: req.ip,
      metadata: { walletAddress },
    },
  });

  return ApiResponse.success(res, { token, user: sanitizeUser(user) }, "Login successful");
});

const me = asyncHandler(async (req, res) => {
  return ApiResponse.success(res, sanitizeUser(req.user));
});

function sanitizeUser(user) {
  const { id, walletAddress, email, role, createdAt } = user;
  return { id, walletAddress, email, role, createdAt };
}

module.exports = { getNonce, verifySignature, me };
