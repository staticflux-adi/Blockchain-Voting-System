# Resume Description & Interview Preparation

## Resume Bullet Points (choose 3–5 depending on space)

**ChainVote — Decentralized Blockchain Voting Platform** | *Personal Project*
`React · Next.js · TypeScript · Solidity · Hardhat · Node.js · PostgreSQL · Ethereum`

- Architected and built a full-stack decentralized voting platform on
  Ethereum (Solidity/Hardhat) enabling tamper-proof elections with
  cryptographically enforced one-vote-per-wallet integrity, using
  OpenZeppelin's Ownable, Pausable, and ReentrancyGuard patterns.
- Designed a 4-contract system (`ElectionFactory`, `Election`,
  `CandidateManager`, `VoterRegistry`) with isolated per-election storage,
  achieving 95%+ test coverage across 30+ Hardhat unit tests covering access
  control, reentrancy, and double-voting attack vectors.
- Implemented wallet-signature authentication (nonce + `ethers.verifyMessage`)
  as a passwordless, cryptographically verifiable alternative to traditional
  login, paired with JWT session management and role-based access control.
- Built a privacy-preserving architecture where the PostgreSQL layer never
  stores vote choices — only the blockchain does — making election results
  independently verifiable by any third party via on-chain event replay.
- Developed a real-time blockchain event indexer (ethers.js) that mirrors
  on-chain state to Postgres for fast UI reads without compromising the
  chain's role as the single source of truth for vote tallies.
- Deployed a production CI/CD pipeline (GitHub Actions) running contract
  static analysis (Slither), full test suites, and automated deploys to
  Vercel (frontend) and Render (backend + PostgreSQL).

## One-Line Summary (for a projects list / portfolio card)
> A full-stack decentralized voting platform where votes are recorded
> immutably on Ethereum, voter privacy is preserved by design, and anyone
> can independently verify election integrity — no trust in a central
> server required.

---

## Interview Questions & Answers

### System Design / Architecture

**Q: Why split the smart contracts into four separate files instead of one contract?**
A: Separation of concerns and smaller audit surface per contract.
`VoterRegistry` and `CandidateManager` are each deployed fresh per election
by `Election`'s constructor, so state never leaks between elections, and
each piece can be reasoned about (and tested) independently. It also opens
an upgrade path — e.g., swapping `VoterRegistry` for a zk-proof-gated
version later without touching vote-counting logic in `Election` or
`CandidateManager`.

**Q: Why does the backend exist at all if the blockchain is the source of truth?**
A: The chain guarantees *correctness*, not *usability*. Reading candidate
lists, photos, and historical turnout directly from the chain on every page
load would mean dozens of RPC calls and a slow, expensive UX. The backend
is a caching/indexing convenience layer — if it went down entirely, every
vote could still be independently verified on Etherscan, and the frontend
can fall back to direct on-chain reads.

**Q: What's your data consistency story between Postgres and the chain?**
A: A background event indexer (`eventIndexer.job.js`) listens to
`VoteCast`/`ElectionEnded` events and mirrors confirmations into Postgres.
Any read that needs to be *authoritative* (current vote tallies, results)
hits the chain live rather than trusting the cache — see
`getElectionOnChainState()` called from both the election detail and
analytics endpoints.

### Blockchain / Solidity Specific

**Q: How do you prevent double voting?**
A: Two layers: `VoterRegistry.markVoted()` sets a boolean flag on the
voter's address the moment a vote is accepted, and `isEligible()` (checked
at the top of `Election.vote()`) requires both "is registered" AND "has not
voted." State is updated *before* any further logic executes (checks-
effects-interactions), and `nonReentrant` adds defense-in-depth against
reentrant double-counting even though `vote()` makes no external calls to
untrusted contracts.

**Q: Walk me through what happens if two voters submit transactions in the
same block.**
A: Ethereum transactions within a block are still processed sequentially by
the EVM — there's no true concurrency at the state level. Both
transactions will be mined, but processed one after another in whatever
order the miner/validator includes them; each independently re-checks
`isEligible()` against the state *as of its own execution*, so there's no
race condition that allows a double count.

**Q: Why use custom errors (`error NotEligible()`) instead of
`require(condition, "message")`?**
A: Custom errors are significantly cheaper on gas (no string storage/copy
cost) and, since Solidity 0.8.4, are natively supported with structured
data. They also avoid revealing verbose internal state details in revert
strings that could otherwise aid someone probing contract behavior.

**Q: How would you upgrade a deployed contract if you found a bug?**
A: As written, these contracts are *not* upgradeable (deliberately — for an
immutable audit trail, mutability is itself a risk). The realistic mitigation
is `Pausable`: `pause()` freezes new votes immediately while the team
investigates, without altering already-cast votes. For a next version, I'd
evaluate a proxy pattern (OpenZeppelin's UUPS) — but upgradeability adds its
own trust assumptions (who controls the proxy admin?) that need to be
weighed against a voting system's need for immutability guarantees.

**Q: How do you handle gas costs for the voter?**
A: In this v1, each voter pays their own gas for `vote()` — acceptable for
a testnet demo but a real barrier for adoption. Documented as a Future
Enhancement: either deploy to an L2 rollup to cut costs to fractions of a
cent, or implement meta-transactions (ERC-2771) where the platform
sponsors gas via a relayer while the voter still cryptographically signs
their own vote.

### Security

**Q: What's your threat model for the admin role?**
A: A compromised or malicious admin private key could add fraudulent
candidates before voting starts, or fail to end an election — but critically
*cannot* alter votes once cast, remove a cast vote, or vote on someone
else's behalf, because those actions require the voter's own wallet
signature. The documented mitigation for admin-key risk is moving election
ownership to a Gnosis Safe multisig requiring N-of-M approvals.

**Q: How do you prevent replay attacks on the wallet-signature login?**
A: Each login attempt requires a fresh, single-use nonce embedded in the
signed message. The nonce is deleted immediately after successful
verification and expires after 5 minutes if unused, so a captured signature
can't be reused for a second login.

**Q: Why not just use a normal username/password system?**
A: It would defeat the purpose of a trustless system — the whole point is
that voter identity is a cryptographic wallet, not a credential the server
custodies. Wallet-signature auth (`ethers.verifyMessage`) proves control of
the private key without the server ever seeing it, and ties authentication
directly to the same identity that casts the on-chain vote.

### Trade-offs / Critical Thinking

**Q: Is this system actually anonymous?**
A: Not fully — it's *pseudonymous* and privacy-preserving by design at the
application layer (Postgres never stores vote choices, and wallet addresses
aren't tied to real-world identity in the votes data path), but a wallet
address casting a vote is publicly visible on-chain, and a sufficiently
motivated observer correlating on-chain activity could infer things over
time. True ballot secrecy at the cryptographic level would need a
commit-reveal scheme or zk-SNARKs — documented explicitly as a v2
direction rather than glossed over.

**Q: What would break first at scale (100,000 voters)?**
A: Gas costs and per-vote latency on L1 Ethereum — 100k individual
`vote()` transactions at mainnet gas prices would be both slow and
expensive. That's the primary argument for the L2 migration path in Future
Enhancements; a rollup handles that volume for a small fraction of the cost
and time.

**Q: Why PostgreSQL and not just index everything from the chain on read?**
A: Relational queries (search, filter by status, join candidate + election
data for a dashboard) are what Postgres is good at; a blockchain is a poor
fit for that access pattern. Splitting "what must be trustless" (vote
validity, tallies) from "what's just operational data" (metadata, UI
convenience) is a deliberate architectural boundary, not a compromise.
