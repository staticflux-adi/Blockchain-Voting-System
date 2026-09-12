const prisma = require("../config/db");
const logger = require("../utils/logger");
const { provider, getFactoryContract, getElectionContract } = require("../services/blockchain.service");

/**
 * Listens for on-chain events across all deployed elections and mirrors
 * transaction confirmations into Postgres for fast UI reads (voting
 * history, admin dashboard "recent activity"). This job NEVER reads or
 * stores candidateId/choice — only that a VoteCast happened, by whom
 * (wallet), and when — matching the privacy model in docs/01-ARCHITECTURE.md §5.
 */
async function startEventIndexer() {
  const factory = getFactoryContract();

  // Index events from all currently-deployed elections
  const electionAddresses = await factory.getElections();
  electionAddresses.forEach(attachElectionListeners);

  // Listen for newly-deployed elections and attach listeners live
  factory.on("ElectionCreated", (electionAddress) => {
    logger.info(`New election deployed: ${electionAddress} — attaching listeners`);
    attachElectionListeners(electionAddress);
  });

  logger.info(`Event indexer attached to ${electionAddresses.length} existing election(s)`);
}

function attachElectionListeners(address) {
  const contract = getElectionContract(address);

  contract.on("VoteCast", async (voter, timestamp, event) => {
    try {
      const user = await prisma.user.findUnique({ where: { walletAddress: voter.toLowerCase() } });
      const election = await prisma.election.findUnique({ where: { contractAddress: address.toLowerCase() } });
      if (!user || !election) return;

      await prisma.transaction.updateMany({
        where: { userId: user.id, electionId: election.id, txType: "VOTE", status: "PENDING" },
        data: {
          status: "CONFIRMED",
          txHash: event.log.transactionHash,
          blockNumber: event.log.blockNumber,
        },
      });

      logger.info(`Confirmed VOTE tx for wallet ${voter} in election ${address}`);
    } catch (err) {
      logger.error("Error indexing VoteCast event", err);
    }
  });

  contract.on("ElectionEnded", async (endTime, winnerId, winnerVotes) => {
    try {
      await prisma.election.updateMany({
        where: { contractAddress: address.toLowerCase() },
        data: { status: "ENDED" },
      });
      logger.info(`Election ${address} ended on-chain. Winner candidate #${winnerId}`);
    } catch (err) {
      logger.error("Error indexing ElectionEnded event", err);
    }
  });
}

module.exports = { startEventIndexer };
