const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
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
  const { id, walletAddress, email, name, role, createdAt, passwordHash } = user;
  return { id, walletAddress, email, name, role, createdAt, hasPassword: Boolean(passwordHash) };
}

const BCRYPT_ROUNDS = 12;
// Compared against when an email is unknown, so "no such user" and "wrong password" take the same time.
const DUMMY_HASH = bcrypt.hashSync("chainvote-timing-equaliser", BCRYPT_ROUNDS);

const issueToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" });

const normaliseEmail = (email) => String(email).trim().toLowerCase();

/* ------------------------------------------------------------------ */
/* Email + password accounts                                           */
/* ------------------------------------------------------------------ */

const register = asyncHandler(async (req, res) => {
  const email = normaliseEmail(req.body.email);
  const name = String(req.body.name).trim();

  const existing = await prisma.user.findUnique({ where: { email } });
  // A deliberately vague message would hide that the email is taken, but sign-up forms need to say so to be usable.
  if (existing) throw new ApiError(409, "An account with this email already exists. Try signing in instead.");

  const passwordHash = await bcrypt.hash(req.body.password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({ data: { email, name, passwordHash, role: "VOTER" } });

  await prisma.auditLog.create({ data: { actorId: user.id, action: "ACCOUNT_REGISTERED", ipAddress: req.ip } });
  return ApiResponse.success(res, { token: issueToken(user), user: sanitizeUser(user) }, "Account created", 201);
});

const login = asyncHandler(async (req, res) => {
  const email = normaliseEmail(req.body.email);
  const user = await prisma.user.findUnique({ where: { email } });

  const ok = await bcrypt.compare(req.body.password, user?.passwordHash || DUMMY_HASH);
  if (!user || !user.passwordHash || !ok) throw new ApiError(401, "Invalid email or password");

  await prisma.auditLog.create({ data: { actorId: user.id, action: "EMAIL_LOGIN", ipAddress: req.ip } });
  return ApiResponse.success(res, { token: issueToken(user), user: sanitizeUser(user) }, "Login successful");
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await prisma.user.update({ where: { id: req.user.id }, data: { name: String(req.body.name).trim() } });
  return ApiResponse.success(res, sanitizeUser(user), "Profile updated");
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!req.user.passwordHash) throw new ApiError(400, "This account has no password yet.");
  if (!(await bcrypt.compare(currentPassword, req.user.passwordHash))) throw new ApiError(401, "Current password is incorrect");
  if (currentPassword === newPassword) throw new ApiError(400, "Choose a password you have not used just now");

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash } });
  await prisma.auditLog.create({ data: { actorId: req.user.id, action: "PASSWORD_CHANGED", ipAddress: req.ip } });
  return ApiResponse.success(res, null, "Password updated");
});

/* ------------------------------------------------------------------ */
/* Link a wallet to an existing account (once)                         */
/* ------------------------------------------------------------------ */

const linkNonces = new Map(); // `${userId}` -> { wallet, nonce, expiresAt }. Back with Redis in production.

const linkMessage = (userId, wallet, nonce) =>
  `Link this wallet to your ChainVote account.\n\n` +
  `This only proves you own the wallet. It is free and sends no transaction.\n\n` +
  `Account: ${userId}\nWallet: ${wallet}\nNonce: ${nonce}`;

const getLinkNonce = asyncHandler(async (req, res) => {
  const { walletAddress } = req.query;
  if (!walletAddress || !ethers.isAddress(walletAddress)) throw new ApiError(400, "A valid walletAddress is required");
  if (req.user.walletAddress) throw new ApiError(409, "A wallet is already linked to this account");

  const wallet = walletAddress.toLowerCase();
  const nonce = crypto.randomBytes(16).toString("hex");
  linkNonces.set(req.user.id, { wallet, nonce, expiresAt: Date.now() + 5 * 60 * 1000 });
  return ApiResponse.success(res, { message: linkMessage(req.user.id, wallet, nonce), nonce });
});

const linkWallet = asyncHandler(async (req, res) => {
  const wallet = String(req.body.walletAddress).toLowerCase();
  if (req.user.walletAddress) throw new ApiError(409, "A wallet is already linked to this account");

  const record = linkNonces.get(req.user.id);
  if (!record || record.expiresAt < Date.now() || record.wallet !== wallet) {
    throw new ApiError(401, "Verification expired. Please start again.");
  }

  let recovered;
  try {
    recovered = ethers.verifyMessage(linkMessage(req.user.id, wallet, record.nonce), req.body.signature);
  } catch {
    throw new ApiError(401, "Invalid signature");
  }
  if (recovered.toLowerCase() !== wallet) throw new ApiError(401, "Signature does not match this wallet");
  linkNonces.delete(req.user.id); // single use

  const updated = await prisma.$transaction(async (tx) => {
    const holder = await tx.user.findUnique({ where: { walletAddress: wallet } });

    if (holder && holder.id !== req.user.id) {
      // A wallet that already belongs to another real (email) account can never be taken over.
      if (holder.passwordHash || holder.email) throw new ApiError(409, "This wallet is already linked to another account");

      // The wallet-only row was created by an admin importing voters (or by an older wallet sign-in).
      // Move everything it owns onto this account so existing registrations and history carry over.
      await tx.voterRegistration.updateMany({ where: { userId: holder.id }, data: { userId: req.user.id } });
      await tx.transaction.updateMany({ where: { userId: holder.id }, data: { userId: req.user.id } });
      await tx.auditLog.updateMany({ where: { actorId: holder.id }, data: { actorId: req.user.id } });
      await tx.election.updateMany({ where: { createdBy: holder.id }, data: { createdBy: req.user.id } });
      await tx.user.delete({ where: { id: holder.id } });

      // The owner proved control of the wallet, so a role granted to it (e.g. ADMIN) comes along.
      const role = holder.role === "ADMIN" || req.user.role === "ADMIN" ? "ADMIN" : "VOTER";
      await tx.auditLog.create({ data: { actorId: req.user.id, action: "WALLET_LINKED_MERGED", metadata: { wallet, carriedRole: holder.role } } });
      return tx.user.update({ where: { id: req.user.id }, data: { walletAddress: wallet, role } });
    }

    await tx.auditLog.create({ data: { actorId: req.user.id, action: "WALLET_LINKED", metadata: { wallet } } });
    return tx.user.update({ where: { id: req.user.id }, data: { walletAddress: wallet } });
  });

  // The token embeds the role, so reissue it in case linking changed the role.
  return ApiResponse.success(res, { token: issueToken(updated), user: sanitizeUser(updated) }, "Wallet linked");
});

/// Only allowed while the wallet has never been used, so a mistaken link can be fixed without
/// letting anyone detach a wallet that already has registrations or votes behind it.
const unlinkWallet = asyncHandler(async (req, res) => {
  if (!req.user.walletAddress) throw new ApiError(400, "No wallet is linked");
  const [registrations, transactions] = await Promise.all([
    prisma.voterRegistration.count({ where: { userId: req.user.id } }),
    prisma.transaction.count({ where: { userId: req.user.id } }),
  ]);
  if (registrations > 0 || transactions > 0) {
    throw new ApiError(409, "This wallet is already part of an election record and can no longer be changed.");
  }
  if (!req.user.passwordHash) throw new ApiError(400, "Set up a password before removing the only way to sign in.");

  const user = await prisma.user.update({ where: { id: req.user.id }, data: { walletAddress: null } });
  await prisma.auditLog.create({ data: { actorId: req.user.id, action: "WALLET_UNLINKED", ipAddress: req.ip } });
  return ApiResponse.success(res, sanitizeUser(user), "Wallet removed");
});

module.exports = { getNonce, verifySignature, me, register, login, updateProfile, changePassword, getLinkNonce, linkWallet, unlinkWallet };
