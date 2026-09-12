# Testing Strategy

Testing is layered to match the trust boundary of each component: the
smart contracts get the deepest scrutiny (immutable once deployed), the
backend gets integration coverage around auth and data integrity, and the
frontend gets component + e2e coverage of the critical voting flow.

## 1. Smart Contract Testing (Hardhat + Chai)

**Target: >95% line/branch coverage on `Election.sol`, `VoterRegistry.sol`, `CandidateManager.sol`.**

| Category | Example cases |
|---|---|
| Happy path | Register → start → vote → end → correct winner |
| Access control | Non-owner cannot addCandidate/registerVoter/startElection/pause |
| One-vote enforcement | Second vote() from same wallet reverts with `NotEligible` |
| Unauthorized voting | Unregistered wallet reverts with `NotEligible` |
| Time window | vote() before startTime or after endTime reverts |
| State machine | Cannot addCandidate after ACTIVE; cannot vote before ACTIVE; cannot double-end |
| Emergency pause | pause() blocks vote(); unpause() restores it; only owner can toggle |
| Reentrancy | Malicious receiver contract cannot re-enter vote() (nonReentrant + no external untrusted calls) |
| Factory isolation | Two elections deployed via the same Factory have fully independent voter/candidate state |
| Gas | `test:gas` script tracks gas cost regressions per PR via hardhat-gas-reporter |
| Fuzzing (optional) | Foundry/Echidna property tests: "sum of candidate voteCounts always equals totalVotesCast" |

Run:
```bash
cd contracts
npx hardhat test
npx hardhat coverage
npx hardhat test --grep "reentrancy"
```

**Static analysis:** Slither run in CI (`contracts-ci.yml`) catches common
vulnerability classes (reentrancy, unchecked calls, integer issues) beyond
what unit tests exercise.

## 2. Backend Testing (Jest + Supertest)

| Layer | What's tested |
|---|---|
| Unit | Controllers with mocked Prisma client + mocked ethers provider |
| Integration | Full request/response cycle against a test Postgres DB (via `docker-compose.test.yml`), real Prisma migrations |
| Auth | Nonce issuance → signature verification → JWT issuance; expired/reused nonce rejected; tampered signature rejected |
| Validation | express-validator rules reject malformed payloads (422 with field-level errors) |
| Rate limiting | Exceeding configured limits returns 429 |
| Privacy invariant | Static test asserting no Prisma model/field in `schema.prisma` stores a vote→candidate mapping (regression guard against accidentally adding one) |

Example:
```bash
cd backend
npm test                    # jest --coverage
npm test -- auth.test.js
```

## 3. Frontend Testing

| Layer | Tooling | Focus |
|---|---|---|
| Component | Jest + React Testing Library | `ElectionCard`, `WalletConnectButton` render states (loading/connected/error) |
| Hook | RTL `renderHook` | `useWallet` state transitions with mocked `window.ethereum` |
| Integration | MSW (mock service worker) | API-dependent pages render correctly against mocked `/api/elections/:id` |
| E2E | Playwright | Full flow: connect wallet (mocked provider) → select candidate → vote → see confirmation, using a local Hardhat node + test wallet |

E2E happy-path script (conceptual):
```bash
npx hardhat node &                          # local chain
npx hardhat run scripts/deploy.js --network localhost
npm run dev --workspace backend &
npm run dev --workspace frontend &
npx playwright test e2e/vote-flow.spec.ts
```

## 4. Security Testing

- **Manual pen-test checklist** run before each release — see
  `docs/06-SECURITY-CHECKLIST.md`.
- **Dependency scanning:** `npm audit` / GitHub Dependabot on all three
  packages (contracts, backend, frontend).
- **Contract audit posture:** treat Slither + full unit/branch coverage as
  the baseline for a portfolio project; a production system handling real
  elections would additionally get a third-party manual audit before
  mainnet deployment.

## 5. CI Gates

A PR cannot merge to `main` unless:
- [ ] `hardhat test` passes with no skipped tests
- [ ] Contract coverage ≥ 90%
- [ ] Backend Jest suite passes
- [ ] Frontend build succeeds + lints clean
- [ ] Slither reports no High/Critical findings
