const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const compression = require("compression");
const morgan = require("morgan");
const csurf = require("csurf");

const { apiLimiter } = require("./middleware/rateLimiter");
const errorHandler = require("./middleware/errorHandler");
const logger = require("./utils/logger");

const authRoutes = require("./routes/auth.routes");
const electionRoutes = require("./routes/election.routes");
const candidateRoutes = require("./routes/candidate.routes");
const voteRoutes = require("./routes/vote.routes");
const analyticsRoutes = require("./routes/analytics.routes");
const adminRoutes = require("./routes/admin.routes");
const adminDashboardRoutes = require("./routes/adminDashboard.routes");
const voterRoutes = require("./routes/voter.routes");

const app = express();

// --- Security headers ---
app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  })
);

// --- Parsers ---
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(compression());

// --- Request logging ---
app.use(morgan("combined", { stream: { write: (msg) => logger.info(msg.trim()) } }));

// --- Global rate limiting (per-route limiters applied additionally below) ---
app.use("/api", apiLimiter);

// --- CSRF protection for cookie-based session routes (JWT-in-header routes are exempt) ---
const csrfProtection = csurf({ cookie: { httpOnly: true, sameSite: "strict" } });
app.get("/api/csrf-token", csrfProtection, (req, res) => {
  res.json({ csrfToken: req.csrfToken() });
});

// --- Routes ---
// authLimiter is applied per route inside auth.routes.js, so GET /auth/me (called on every page load) is not throttled like a login attempt.
app.use("/api/auth", authRoutes);
app.use("/api/elections", electionRoutes);
app.use("/api/candidates", candidateRoutes);
app.use("/api/votes", voteRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/admin", adminDashboardRoutes); // dashboard, election management, candidates (additive)
app.use("/api/voter", voterRoutes); // voter dashboard, election lists by phase, results (additive)

app.get("/health", (req, res) => res.json({ status: "ok", timestamp: Date.now() }));

// --- 404 ---
app.use((req, res) => res.status(404).json({ success: false, message: "Route not found" }));

// --- Centralized error handler (must be last) ---
app.use(errorHandler);

module.exports = app;
