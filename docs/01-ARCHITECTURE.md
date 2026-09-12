# System Architecture

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        A[Next.js Frontend<br/>React + TypeScript + Tailwind]
        MM[MetaMask Wallet]
    end

    subgraph Backend["Application Layer"]
        API[Express.js REST API]
        AUTH[Auth Service<br/>JWT + Wallet Signature]
        IDX[Blockchain Event Indexer<br/>listens for on-chain events]
        AN[Analytics Service]
    end

    subgraph Data["Data Layer"]
        PG[(PostgreSQL<br/>metadata, audit log, users)]
        IPFS[(IPFS<br/>candidate photos, manifests)]
    end

    subgraph Chain["Blockchain Layer (Sepolia Testnet)"]
        FAC[ElectionFactory.sol]
        ELE[Election.sol]
        CM[CandidateManager.sol]
        VR[VoterRegistry.sol]
    end

    A -- "connect / sign" --> MM
    MM -- "signed tx / signature" --> A
    A -- "REST calls (JWT)" --> API
    A -- "read-only calls + tx submission" --> Chain
    API --> AUTH
    API --> AN
    API --> PG
    API --> IPFS
    IDX -- "listens to events" --> Chain
    IDX -- "writes tx hash / audit rows" --> PG
    FAC -- "deploys" --> ELE
    ELE --> CM
    ELE --> VR
```

**Design principle:** the frontend talks to the blockchain *directly* (via
ethers.js + MetaMask) for anything that must be trustless — casting a vote,
reading results, verifying a transaction. The backend is a **convenience and
indexing layer**, not a source of truth: it caches metadata, serves images
from IPFS gateways, handles admin auth, and pre-aggregates analytics so the
UI doesn't have to make hundreds of RPC calls. If the backend disappeared,
every vote could still be independently verified on Etherscan.

## 2. Component Responsibility Matrix

| Layer | Owns | Never touches |
|---|---|---|
| Smart Contracts | Vote validity, one-vote-per-wallet, tallying, eligibility enforcement | Voter's real-world identity, PII |
| Backend/Postgres | Election metadata, candidate profiles, IPFS hashes, tx history, audit logs, admin accounts | Vote choices, private keys |
| Frontend | Wallet connection, tx construction, UX, client-side validation | Nothing trusted — all critical logic re-validated on-chain |
| IPFS | Immutable content-addressed storage for photos & manifests | Mutable state |

## 3. Database ER Diagram

```mermaid
erDiagram
    USERS ||--o{ ELECTIONS : creates
    USERS ||--o{ VOTER_REGISTRATIONS : "registers as"
    ELECTIONS ||--o{ CANDIDATES : has
    ELECTIONS ||--o{ VOTER_REGISTRATIONS : whitelists
    ELECTIONS ||--o{ TRANSACTIONS : generates
    ELECTIONS ||--o{ AUDIT_LOGS : records
    USERS ||--o{ TRANSACTIONS : submits
    CANDIDATES ||--o{ TRANSACTIONS : "referenced by (vote txs, no linkage stored)"

    USERS {
        uuid id PK
        string wallet_address UK
        string email
        string role "ADMIN | VOTER"
        string kyc_status
        timestamp created_at
    }

    ELECTIONS {
        uuid id PK
        uuid created_by FK
        string title
        string description
        string contract_address UK
        string ipfs_manifest_hash
        timestamp start_time
        timestamp end_time
        string status "DRAFT|ACTIVE|ENDED|CANCELLED"
        timestamp created_at
    }

    CANDIDATES {
        uuid id PK
        uuid election_id FK
        int on_chain_id
        string name
        string party
        string bio
        string ipfs_photo_hash
        timestamp created_at
    }

    VOTER_REGISTRATIONS {
        uuid id PK
        uuid election_id FK
        uuid user_id FK
        string wallet_address
        string status "PENDING|APPROVED|REJECTED"
        timestamp registered_at
    }

    TRANSACTIONS {
        uuid id PK
        uuid election_id FK
        uuid user_id FK
        string tx_hash UK
        string tx_type "REGISTER|VOTE|CREATE_ELECTION|END_ELECTION"
        string status "PENDING|CONFIRMED|FAILED"
        int block_number
        timestamp created_at
    }

    AUDIT_LOGS {
        uuid id PK
        uuid election_id FK
        uuid actor_id FK
        string action
        jsonb metadata
        string ip_address
        timestamp created_at
    }
```

> ⚠️ **Note the absence of a `votes` table with candidate choices.** There is
> intentionally no column anywhere in Postgres that stores *which candidate a
> specific wallet voted for*. The `TRANSACTIONS` table records that a wallet
> submitted a `VOTE` transaction (for UI history / "you voted ✅" state) but
> the choice itself lives only in the `Election` contract's internal vote
> counters and the `VoteCast(voter, electionId)` event (which — by design —
> does **not** emit the candidate ID in a way that's trivially replayable
> without the aggregate tally; see §5 Privacy Model).

## 4. Smart Contract Architecture

```mermaid
classDiagram
    class ElectionFactory {
        +address[] deployedElections
        +createElection(title, description, startTime, endTime) address
        +getElections() address[]
        +owner() address
        event ElectionCreated(address indexed electionAddress, address indexed creator)
    }

    class Election {
        -VoterRegistry voterRegistry
        -CandidateManager candidateManager
        -mapping hasVoted
        -ElectionState state
        +addCandidate(name, ipfsHash)
        +registerVoter(address)
        +vote(candidateId)
        +startElection()
        +endElection()
        +getResults() Candidate[]
        +getWinner() Candidate
        +pause()
        +unpause()
        event VoteCast(address indexed voter, uint256 timestamp)
        event ElectionStarted()
        event ElectionEnded(uint256 winnerId)
    }

    class CandidateManager {
        -Candidate[] candidates
        +addCandidate(name, ipfsHash)
        +getCandidate(id) Candidate
        +incrementVote(id)
        +getAllCandidates() Candidate[]
    }

    class VoterRegistry {
        -mapping isRegistered
        -mapping hasVoted
        +registerVoter(address)
        +batchRegisterVoters(address[])
        +isEligible(address) bool
        +markVoted(address)
    }

    ElectionFactory --> Election : deploys
    Election --> CandidateManager : composes
    Election --> VoterRegistry : composes
    Election --|> "Ownable, Pausable, ReentrancyGuard" : inherits (OZ)
```

**Why 4 separate contracts instead of one monolith?**
- **Separation of concerns** → easier auditing, smaller attack surface per contract.
- **Upgradability path** → `VoterRegistry` could later be swapped for a
  zk-proof-gated or DID-gated registry without touching vote-counting logic.
- **Gas efficiency** → `CandidateManager` reads are isolated from
  `VoterRegistry` writes, reducing storage collision risk.
- **Reusability** → `ElectionFactory` lets one deployment serve unlimited
  independent elections, each with its own isolated storage (no shared
  mutable state between elections).

## 5. Privacy Model (vote secrecy vs. verifiability)

This reference implementation uses the **pragmatic / transparent-ballot
model** appropriate for organizational elections (student unions, DAOs, club
boards) where *turnout + tally* must be public but the platform still avoids
storing PII against choices in its own database:

- On-chain: `mapping(address => uint256) private votedFor` is **private**
  (not readable by other contracts) and only aggregate `voteCounts[candidateId]`
  is exposed via `getResults()`. Anyone can verify the *sum* is correct by
  replaying `VoteCast` events and comparing to `hasVoted` state, without the
  event itself exposing candidate choice in plaintext to indexers.
- Off-chain: the wallet address is never mapped to a real-world identity in
  the votes/transactions data path (KYC, if enabled, is a separate
  registration-time attestation, decoupled from the vote transaction).

**Documented extension for ballot-level secrecy:** for elections requiring
full cryptographic secrecy (e.g., political elections), §7 of
[Future Enhancements](./07-FUTURE-ENHANCEMENTS.md) describes upgrading to a
commit-reveal or zk-SNARK (semaphore-style) voting scheme so that not even
the aggregate contract owner can link `msg.sender` to a specific candidate ID
in the mempool.

## 6. Sequence: Casting a Vote

```mermaid
sequenceDiagram
    participant U as Voter (Browser)
    participant MM as MetaMask
    participant FE as Next.js Frontend
    participant SC as Election Contract
    participant BE as Backend API
    participant DB as PostgreSQL

    U->>FE: Click "Vote for Candidate X"
    FE->>SC: eth_call isEligible(wallet) [read]
    SC-->>FE: true
    FE->>MM: Request tx signature: vote(candidateId)
    MM->>U: Show confirmation prompt
    U->>MM: Approve
    MM->>SC: Submit signed transaction
    SC->>SC: require(!hasVoted[msg.sender])
    SC->>SC: require(state == ACTIVE)
    SC->>SC: voteCounts[candidateId]++ , hasVoted[msg.sender] = true
    SC-->>MM: emit VoteCast(voter, timestamp)
    MM-->>FE: tx hash
    FE->>U: Show "Vote submitted — pending confirmation"
    Note over BE: Event indexer listens in background
    SC-->>BE: VoteCast event (via WebSocket/polling)
    BE->>DB: INSERT INTO transactions (tx_type=VOTE, status=CONFIRMED)
    FE->>U: Poll tx receipt → "✅ Vote Confirmed" + Etherscan link
```

## 7. Full Folder Structure

```
chainvote/
├── frontend/
│   ├── src/
│   │   ├── app/                       # Next.js App Router
│   │   │   ├── (auth)/login/
│   │   │   ├── (admin)/admin/
│   │   │   │   ├── dashboard/
│   │   │   │   ├── elections/[id]/
│   │   │   │   ├── elections/create/
│   │   │   │   └── voters/
│   │   │   ├── (voter)/elections/
│   │   │   │   ├── [id]/
│   │   │   │   └── [id]/verify/
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx
│   │   ├── components/
│   │   │   ├── ui/                    # buttons, cards, modals (shadcn-style)
│   │   │   ├── wallet/                # WalletConnectButton, WalletBadge
│   │   │   ├── election/              # ElectionCard, CountdownTimer
│   │   │   ├── candidate/             # CandidateCard, CandidateForm
│   │   │   ├── charts/                # ResultsBarChart, TurnoutGauge
│   │   │   └── layout/                # Navbar, Sidebar, Footer
│   │   ├── hooks/                     # useWallet, useElection, useContract
│   │   ├── lib/
│   │   │   ├── api.ts                 # axios/fetch wrapper
│   │   │   ├── contract.ts            # ethers.js contract instances
│   │   │   ├── auth.ts
│   │   │   └── validators.ts          # zod schemas
│   │   ├── context/                   # WalletProvider, AuthProvider
│   │   ├── types/
│   │   └── styles/
│   ├── public/
│   ├── .env.local.example
│   └── package.json
│
├── backend/
│   ├── src/
│   │   ├── controllers/               # auth, election, candidate, vote, analytics, admin
│   │   ├── routes/
│   │   ├── services/                  # blockchain.service.ts, ipfs.service.ts
│   │   ├── middleware/                # auth.middleware, rateLimiter, errorHandler, validate
│   │   ├── models/ (prisma schema)
│   │   ├── jobs/                      # eventIndexer.job.ts, resultFinalizer.job.ts
│   │   ├── utils/                     # logger, apiResponse, asyncHandler
│   │   ├── config/                    # db.ts, env.ts, contract-abi/
│   │   └── app.ts / server.ts
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── tests/
│   ├── .env.example
│   └── package.json
│
├── contracts/
│   ├── contracts/
│   │   ├── ElectionFactory.sol
│   │   ├── Election.sol
│   │   ├── CandidateManager.sol
│   │   └── VoterRegistry.sol
│   ├── scripts/
│   │   ├── deploy.js
│   │   └── verify.js
│   ├── test/
│   │   ├── Election.test.js
│   │   ├── VoterRegistry.test.js
│   │   └── ElectionFactory.test.js
│   ├── hardhat.config.js
│   └── package.json
│
├── docs/
│   ├── 01-ARCHITECTURE.md
│   ├── 02-API-DOCUMENTATION.md
│   ├── 03-WIREFRAMES.md
│   ├── 04-DEPLOYMENT-GUIDE.md
│   ├── 05-TESTING-STRATEGY.md
│   ├── 06-SECURITY-CHECKLIST.md
│   ├── 07-FUTURE-ENHANCEMENTS.md
│   └── 08-RESUME-AND-INTERVIEW.md
│
├── docker/
│   ├── Dockerfile.frontend
│   ├── Dockerfile.backend
│   └── docker-compose.yml
│
├── .github/
│   └── workflows/
│       ├── ci.yml                     # lint + test on PR
│       ├── contracts-ci.yml           # hardhat compile + test + slither
│       ├── deploy-backend.yml         # Render deploy
│       └── deploy-frontend.yml        # Vercel deploy
│
├── README.md
└── LICENSE
```
