# Security Checklist

## Smart Contract Security

- [x] **Access control** — `Ownable` (OpenZeppelin) gates all admin functions (`addCandidate`, `registerVoter`, `startElection`, `endElection`, `pause`/`unpause`)
- [x] **One-vote enforcement** — `VoterRegistry.isEligible()` checked at the top of `vote()`; `markVoted()` sets state *before* any further logic (checks-effects-interactions)
- [x] **Reentrancy protection** — `ReentrancyGuard.nonReentrant` modifier on `vote()`; no external calls to untrusted/attacker-controlled contracts occur mid-function
- [x] **Emergency pause** — `Pausable` lets the owner freeze voting instantly if a vulnerability or incident is discovered mid-election, without destroying state
- [x] **Custom errors over require-strings** — cheaper gas, and avoids leaking verbose revert reasons that could aid an attacker probing contract logic
- [x] **State machine enforcement** — `inState()` modifier prevents illegal transitions (e.g., adding candidates after voting starts, voting before election is ACTIVE)
- [x] **Time-window double-check** — both `state == ACTIVE` *and* `block.timestamp` bounds are enforced, so a forgotten `endElection()` call can't leave voting silently open
- [x] **Per-election storage isolation** — `CandidateManager`/`VoterRegistry` are freshly deployed per `Election`, so no shared mutable state (and no risk of one election's data bleeding into another)
- [x] **Integer safety** — Solidity ^0.8.x has built-in overflow/underflow checks; `unchecked` blocks used only where bounds are already proven safe (loop counters)
- [x] **Front-running consideration** — vote *choice* is not something MEV bots can profitably front-run (no financial value transferred in `vote()`), but production hardening would add a commit-reveal phase for high-stakes elections (see Future Enhancements)
- [ ] **Third-party audit** — recommended before any mainnet / real-stakes deployment; this repo's own Slither + 95%+ coverage is the baseline, not a substitute

## Backend / API Security

- [x] **JWT authentication** with short-lived tokens + role claims, verified against the live DB user record on every request (not just token trust)
- [x] **Wallet-signature authentication** — `ethers.verifyMessage` cryptographically proves wallet ownership; nonce is single-use and time-boxed (5 min) to prevent replay
- [x] **HTTPS enforced** at the platform edge (Vercel/Render terminate TLS; `helmet` adds `Strict-Transport-Security` headers)
- [x] **Helmet** — sets `X-Content-Type-Options`, `X-Frame-Options`, CSP-friendly defaults
- [x] **Rate limiting** — global + tighter limiters on `/auth/*` and `/votes/record` to blunt brute-force and spam
- [x] **Input validation** — `express-validator` on every mutating route; centralized `validate` middleware returns structured 422s
- [x] **SQL injection protection** — Prisma's parameterized queries; no raw string-concatenated SQL anywhere
- [x] **XSS protection** — API returns JSON only (no server-rendered HTML from user input); frontend uses React's default escaping (no `dangerouslySetInnerHTML` with user data)
- [x] **CSRF protection** — `csurf` middleware on cookie-based routes; primary API auth uses Bearer tokens (not cookies), which are inherently CSRF-resistant
- [x] **Least-privilege data model** — vote *choice* is never written to Postgres in any table (see ER diagram note); only tx metadata is mirrored
- [x] **Centralized error handling** — stack traces and internal error messages are suppressed in production responses; full detail goes to Winston logs only
- [x] **File upload hardening** — `multer` restricts candidate-photo MIME types and size (≤5MB) before anything touches IPFS

## Frontend Security

- [x] **No private key handling** — all signing happens in MetaMask; the app never sees, stores, or transmits a private key or seed phrase
- [x] **Direct on-chain vote submission** — `vote()` is called client-side from the user's own wallet, so there's no server-side single point of failure that could silently alter or drop a vote
- [x] **Network validation** — app checks/enforces Sepolia chain ID before allowing transaction submission, preventing accidental wrong-network votes
- [x] **JWT stored in `localStorage`** (portfolio-scope choice) — production hardening would move to an `httpOnly` secure cookie to reduce XSS-exfiltration risk

## Infrastructure / DevOps

- [x] **Secrets never committed** — `.env.example` files only; real secrets live in Render/Vercel environment settings
- [x] **Dependency scanning** — Dependabot + `npm audit` in CI
- [x] **Least-privilege DB user** — the app's Postgres role has only the grants it needs (no superuser)
- [x] **Automated backups** — managed Postgres daily snapshots
- [x] **CI gate** — PRs cannot merge without passing lint, tests, and Slither static analysis

## Known Trade-offs (documented, not hidden)

| Trade-off | Why | Mitigation path |
|---|---|---|
| Vote choice is technically inferable by a sufficiently motivated indexer correlating mempool timing + gas patterns | Full ballot secrecy requires zk-proofs, out of scope for a v1 reference build | See Future Enhancements §1 (commit-reveal / zk-SNARK voting) |
| Admin key compromise could add fraudulent candidates pre-vote | Single-admin `Ownable` model, simple by design | Upgrade path: multisig (Gnosis Safe) as election owner |
| Backend downtime doesn't stop voting (chain is source of truth) but does degrade UX (no cached candidate list/photos) | Backend is a convenience layer, not a dependency for vote validity | Frontend falls back to direct on-chain reads if API is unreachable |
