const { getElectionOnChainState } = require("./blockchain.service");
const logger = require("../utils/logger");

/**
 * Thin caching layer over the existing getElectionOnChainState().
 * Dashboards fan out across many elections; a short TTL stops a few open browser tabs
 * from turning into hundreds of RPC calls, while staying fresh enough for "live" counts.
 */
const TTL_MS = 15 * 1000;
const CHUNK_SIZE = 5; // limit parallel RPC calls per batch (free-tier RPC providers rate-limit)
const cache = new Map(); // lowercased address -> { at, value }

async function getChainState(address) {
  const key = address.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;

  const value = await getElectionOnChainState(address);
  cache.set(key, { at: Date.now(), value });
  return value;
}

/**
 * Reads several elections without failing the whole request if one RPC call fails.
 * @returns {Promise<Map<string, object|null>>} lowercased contract address -> state (null when the read failed)
 */
async function getChainStates(elections) {
  const result = new Map();
  for (let i = 0; i < elections.length; i += CHUNK_SIZE) {
    const chunk = elections.slice(i, i + CHUNK_SIZE);
    const settled = await Promise.allSettled(chunk.map((e) => getChainState(e.contractAddress)));
    settled.forEach((outcome, idx) => {
      const address = chunk[idx].contractAddress.toLowerCase();
      if (outcome.status === "fulfilled") {
        result.set(address, outcome.value);
      } else {
        logger.warn(`Chain read failed for ${address}: ${outcome.reason?.message || outcome.reason}`);
        result.set(address, null);
      }
    });
  }
  return result;
}

const percentOf = (part, total) => (total > 0 ? Math.round((part / total) * 1000) / 10 : 0);

module.exports = { getChainState, getChainStates, percentOf };
