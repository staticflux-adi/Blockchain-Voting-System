# API Documentation

Base URL: `https://api.chainvote.app/api` (local: `http://localhost:4000/api`)

All authenticated routes require `Authorization: Bearer <JWT>` obtained via
the wallet-signature login flow (`/auth/nonce` → `/auth/verify`).

**Response envelope (all endpoints):**
```json
{ "success": true, "message": "...", "data": { } }
{ "success": false, "message": "...", "errors": [ { "field": "...", "message": "..." } ] }
```

---

## Authentication

### `GET /auth/nonce?walletAddress=0x...`
Returns a one-time message for the wallet to sign.
**Response:** `{ message: string, nonce: string }`

### `POST /auth/verify`
Verifies the signed message and issues a JWT.
```json
{ "walletAddress": "0x...", "signature": "0x..." }
```
**Response:** `{ token: string, user: { id, walletAddress, role, createdAt } }`

### `GET /auth/me` 🔒
Returns the authenticated user's profile.

---

## Elections

### `GET /elections?status=ACTIVE`
Public. Lists elections, optionally filtered by status (`DRAFT|ACTIVE|ENDED|CANCELLED`).

### `GET /elections/:id`
Public. Returns election metadata merged with live on-chain state
(candidates + current vote counts).

### `POST /elections` 🔒 `ADMIN`
Registers off-chain metadata for an election **after** the admin has deployed
it on-chain via `ElectionFactory.createElection(...)` from their own wallet.
```json
{
  "title": "Student Council 2026",
  "description": "Annual election",
  "contractAddress": "0x...",
  "startTime": "2026-09-01T09:00:00Z",
  "endTime": "2026-09-03T18:00:00Z",
  "ipfsManifestHash": "ipfs://..."
}
```

### `PATCH /elections/:id/activate` 🔒 `ADMIN`
Marks the DB record ACTIVE (mirrors `Election.startElection()` on-chain, which
the admin calls separately from their wallet).

### `PATCH /elections/:id/end` 🔒 `ADMIN`
Marks the DB record ENDED (mirrors `Election.endElection()` on-chain).

### `POST /elections/:id/voters` 🔒 `ADMIN`
Records a voter registration in Postgres for admin-side tracking. The
canonical registration is `VoterRegistry.registerVoter()` on-chain, called by
the admin's wallet; this is the searchable/exportable mirror.
```json
{ "walletAddress": "0x..." }
```

---

## Candidates

### `GET /candidates/election/:electionId`
Public. Lists candidate profiles (name, party, bio, IPFS photo) for an election.

### `GET /candidates/:id`
Public. Single candidate profile.

### `POST /candidates` 🔒 `ADMIN` — `multipart/form-data`
Adds a candidate's off-chain profile + uploads photo to IPFS. `onChainId` must
match the id returned by `Election.addCandidate()` on-chain.
| field | type |
|---|---|
| electionId | uuid |
| onChainId | int |
| name | string |
| party | string (optional) |
| bio | string (optional) |
| photo | file (optional, jpeg/png/webp, ≤5MB) |

---

## Votes

> Casting a vote is **not** a backend endpoint — it's a direct
> `Election.vote(candidateId)` transaction signed by the voter's wallet via
> ethers.js/MetaMask. The endpoints below only track transaction metadata.

### `POST /votes/record` 🔒
Called right after a vote tx is submitted, so the UI has instant "pending"
history. Does **not** accept or store a candidate choice.
```json
{ "electionId": "uuid", "txHash": "0x..." }
```

### `GET /votes/verify/:txHash`
Public. Confirms a transaction was mined and its status, without exposing
candidate choice.
**Response:** `{ verified: boolean, status, blockNumber, confirmations }`

### `GET /votes/eligibility?electionId=...&walletAddress=0x...` 🔒
Checks on-chain eligibility (registered + not yet voted) for a wallet.

### `GET /votes/history` 🔒
Returns the authenticated user's own voting transaction history (election +
tx hash + status — never candidate choice).

---

## Analytics

### `GET /analytics/election/:id`
Public — results are meant to be transparent. Returns live tallies pulled
directly from the chain.
```json
{
  "totalVotes": 812,
  "totalRegistered": 1000,
  "turnoutPercentage": 81.2,
  "candidateRankings": [{ "id": 0, "name": "Alice Johnson", "voteCount": 480 }],
  "electionState": "ACTIVE"
}
```

### `GET /analytics/admin/summary` 🔒 `ADMIN`
Dashboard summary: active election count, total voters, total votes cast
across all elections, recent audit-log activity.

---

## Admin

All routes below require `ADMIN` role.

### `GET /admin/elections/:id/registrations`
List voter registration requests (with status) for an election.

### `PATCH /admin/registrations/:id`
Approve/reject a pending registration.
```json
{ "status": "APPROVED" }
```

### `GET /admin/elections/:id/export`
Downloads final results as CSV (candidate name + vote count), sourced live
from the chain.

---

## Rate Limits

| Scope | Limit |
|---|---|
| Global `/api/*` | 100 req / 15 min / IP |
| `/api/auth/*` | 15 req / 10 min / IP |
| `/api/votes/record` | 5 req / min / IP |

## Error Codes

| Status | Meaning |
|---|---|
| 400 | Malformed request |
| 401 | Missing/invalid/expired JWT or signature |
| 403 | Authenticated but insufficient role |
| 404 | Resource not found |
| 409 | Conflict (e.g. duplicate wallet registration) |
| 422 | Validation failure (see `errors[]`) |
| 429 | Rate limit exceeded |
| 500 | Internal server error (sanitized in production) |
