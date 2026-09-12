const jwt = require("jsonwebtoken");
const { ApiError, asyncHandler } = require("../utils/apiResponse");
const prisma = require("../config/db");

/// Verifies the Bearer JWT issued after successful wallet-signature login,
/// then attaches the authenticated user (from DB, not just token claims) to req.
const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new ApiError(401, "Authentication token missing");
  }

  const token = header.split(" ")[1];
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
  if (!user) throw new ApiError(401, "User no longer exists");

  req.user = user; // { id, walletAddress, role, ... }
  next();
});

/// Role-based access guard, e.g. requireRole("ADMIN")
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new ApiError(403, "Insufficient permissions for this action"));
  }
  next();
};

module.exports = { authenticate, requireRole };
