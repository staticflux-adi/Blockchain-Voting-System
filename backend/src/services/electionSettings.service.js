const prisma = require("../config/db");

/**
 * Category and voting rules are presentation data that the Election table and the contract do not have.
 * Instead of changing the election data structure, they are kept as an append-only "ELECTION_SETTINGS"
 * entry in the existing audit log (metadata is JSON). The newest entry for an election wins, so editing
 * is just writing another entry and the history stays auditable.
 */
const ACTION = "ELECTION_SETTINGS";

const CATEGORIES = ["General", "Student council", "Corporate", "Community", "Organization", "Other"];
const MAX_RULES_LENGTH = 2000;

async function saveElectionSettings({ electionId, actorId, category, rules, ipAddress }) {
  return prisma.auditLog.create({
    data: {
      electionId,
      actorId,
      action: ACTION,
      ipAddress,
      metadata: { category: category || null, rules: rules || null },
    },
  });
}

/** Latest settings for a set of elections in ONE query (no N+1). Returns Map<electionId, {category, rules}>. */
async function getSettingsMap(electionIds) {
  const map = new Map();
  if (!electionIds.length) return map;
  const rows = await prisma.auditLog.findMany({
    where: { action: ACTION, electionId: { in: electionIds } },
    orderBy: { createdAt: "desc" },
    select: { electionId: true, metadata: true },
  });
  for (const row of rows) {
    if (map.has(row.electionId)) continue; // rows are newest-first, so the first one seen is the current one
    const m = row.metadata && typeof row.metadata === "object" ? row.metadata : {};
    map.set(row.electionId, { category: m.category ?? null, rules: m.rules ?? null });
  }
  return map;
}

const EMPTY_SETTINGS = { category: null, rules: null };

module.exports = { saveElectionSettings, getSettingsMap, EMPTY_SETTINGS, CATEGORIES, MAX_RULES_LENGTH };
