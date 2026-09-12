const logger = require("../utils/logger");
const { ApiError } = require("../utils/apiResponse");

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let errors = err.errors || null;

  // Prisma known error shapes
  if (err.code === "P2002") {
    statusCode = 409;
    message = `Duplicate value for field(s): ${err.meta?.target?.join(", ")}`;
  }
  if (err.code === "P2025") {
    statusCode = 404;
    message = "Record not found";
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid authentication token";
  }
  if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Authentication token expired";
  }

  if (!(err instanceof ApiError) && statusCode === 500) {
    // Don't leak internal error details in production
    logger.error(err.stack || err.message);
    if (process.env.NODE_ENV === "production") {
      message = "Internal server error";
      errors = null;
    }
  } else {
    logger.warn(`[${statusCode}] ${message}`);
  }

  res.status(statusCode).json({ success: false, message, errors });
}

module.exports = errorHandler;
