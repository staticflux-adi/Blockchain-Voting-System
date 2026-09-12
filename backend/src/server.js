require("dotenv").config();
const app = require("./app");
const logger = require("./utils/logger");
const { startEventIndexer } = require("./jobs/eventIndexer.job");

const PORT = process.env.PORT || 4000;

const server = app.listen(PORT, () => {
  logger.info(`🚀 ChainVote API listening on port ${PORT} [${process.env.NODE_ENV}]`);
});

// Background job: listens for on-chain events and mirrors tx metadata to Postgres
startEventIndexer().catch((err) => {
  logger.error("Failed to start blockchain event indexer", err);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  logger.info("SIGTERM received — closing server gracefully");
  server.close(() => process.exit(0));
});

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection:", reason);
});
