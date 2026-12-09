/**
 * Election "phase" is derived from the stored status plus the clock, because the DB status
 * only changes when an admin acts (e.g. it stays ACTIVE after endTime until someone calls
 * endElection). Deriving the phase keeps lists correct without a background job.
 *
 *   draft      status DRAFT (still being set up, never shown to voters)
 *   upcoming   activated by the admin, but startTime is still in the future
 *   active     activated and inside [startTime, endTime]
 *   completed  status ENDED, or endTime has passed
 *   cancelled  status CANCELLED
 */
const PHASES = Object.freeze(["draft", "upcoming", "active", "completed", "cancelled"]);

function getElectionPhase(election, now = new Date()) {
  if (election.status === "CANCELLED") return "cancelled";
  if (election.status === "DRAFT") return "draft";
  if (election.status === "ENDED" || now > new Date(election.endTime)) return "completed";
  if (now < new Date(election.startTime)) return "upcoming";
  return "active";
}

/** Prisma `where` fragment equivalent to getElectionPhase(...) === phase, for DB-level filtering. */
function phaseWhere(phase, now = new Date()) {
  switch (phase) {
    case "draft":
      return { status: "DRAFT" };
    case "cancelled":
      return { status: "CANCELLED" };
    case "upcoming":
      return { status: "ACTIVE", startTime: { gt: now } };
    case "active":
      return { status: "ACTIVE", startTime: { lte: now }, endTime: { gte: now } };
    case "completed":
      return { OR: [{ status: "ENDED" }, { status: "ACTIVE", endTime: { lt: now } }] };
    default:
      return {};
  }
}

module.exports = { PHASES, getElectionPhase, phaseWhere };
