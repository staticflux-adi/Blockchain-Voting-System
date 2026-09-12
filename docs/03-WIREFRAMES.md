# UI Wireframes

Text-based wireframes (ASCII layout) for the core screens. These map 1:1
onto the component structure in `docs/01-ARCHITECTURE.md §7`.

## 1. Landing Page

```
┌────────────────────────────────────────────────────────────┐
│  ChainVote                                  [Connect Wallet]│
├────────────────────────────────────────────────────────────┤
│                                                                │
│      Secure. Transparent. Tamper-proof.                      │
│      Blockchain-powered voting for the digital age.          │
│                                                                │
│      [ View Active Elections ]   [ How it works ]             │
│                                                                │
│  ── Active Elections ─────────────────────────────────────── │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐          │
│  │ ElectionCard │ │ ElectionCard │ │ ElectionCard │          │
│  └──────────────┘ └──────────────┘ └──────────────┘          │
└────────────────────────────────────────────────────────────┘
```

## 2. Voter Dashboard

```
┌────────────────────────────────────────────────────────────┐
│  ChainVote            0xAb3...9F2 🟢          [Disconnect]   │
├──────────┬─────────────────────────────────────────────────┤
│ Sidebar  │  My Voting Dashboard                              │
│ • Active │  ┌───────────────┐┌───────────────┐┌────────────┐│
│ • History│  │ Active         ││ Votes Cast    ││ Wallet     ││
│ • Wallet │  │ Elections: 2   ││ Total: 5       ││ 0xAb3...   ││
│          │  └───────────────┘└───────────────┘└────────────┘│
│          │                                                    │
│          │  Active Elections                                  │
│          │  ┌──────────────────────────────────────────────┐│
│          │  │ Student Council 2026      [Vote Now →]        ││
│          │  │ Ends in 2 days · Not yet voted                ││
│          │  └──────────────────────────────────────────────┘│
│          │                                                    │
│          │  Recent Voting History                             │
│          │  ┌──────────────────────────────────────────────┐│
│          │  │ DAO Treasury Vote   ✅ Confirmed  [Etherscan] ││
│          │  └──────────────────────────────────────────────┘│
└──────────┴─────────────────────────────────────────────────┘
```

## 3. Voting Page (candidate selection)

```
┌────────────────────────────────────────────────────────────┐
│  ← Back                                                       │
│  Student Council 2026                                        │
│  Annual election for student council representatives.        │
│                                                                │
│  ○  Alice Johnson                                             │
│     Computer Science, Junior                                  │
│                                                                │
│  ●  Bob Martinez              (selected)                      │
│     Business Admin, Senior                                    │
│                                                                │
│  ○  Carla Nguyen                                               │
│     Political Science, Sophomore                              │
│                                                                │
│              [        Cast Your Vote        ]                 │
│  Your vote is submitted directly to the blockchain — our      │
│  servers never see or store your choice.                      │
└────────────────────────────────────────────────────────────┘
```

## 4. Vote Confirmation State

```
┌────────────────────────────────────────────────────────────┐
│                                                                │
│                         ✅                                    │
│           Your vote has been recorded on-chain.               │
│                                                                │
│         Transaction: 0x8f2a...c19d                            │
│         [ View on Etherscan → ]                                │
│         [ Verify My Vote ]                                     │
│                                                                │
└────────────────────────────────────────────────────────────┘
```

## 5. Admin Dashboard

```
┌────────────────────────────────────────────────────────────┐
│  ChainVote Admin                    admin.eth 🟢  [Logout]   │
├──────────┬─────────────────────────────────────────────────┤
│ Sidebar  │  Admin Dashboard                                  │
│ • Home   │  ┌───────────┐┌───────────┐┌───────────┐┌───────┐│
│ • Elect. │  │ Active: 3 ││ Voters:  ││ Votes:   ││ Turnout ││
│ • Voters │  │           ││ 4,210    ││ 3,102    ││ 73.7%   ││
│ • Analyt.│  └───────────┘└───────────┘└───────────┘└───────┘│
│          │                                                    │
│          │  Votes Over Time (live)      Candidate Rankings   │
│          │  ┌───────────────────┐      ┌───────────────────┐│
│          │  │     📈 chart       │      │  📊 bar chart      ││
│          │  └───────────────────┘      └───────────────────┘│
│          │                                                    │
│          │  Recent Activity                                   │
│          │  • 0xAb3...9F2 voted in "Student Council 2026"     │
│          │  • Election "Board Election" was activated         │
└──────────┴─────────────────────────────────────────────────┘
```

## 6. Create Election (Admin, multi-step)

```
Step 1: Details            Step 2: Candidates        Step 3: Voters
┌──────────────────┐      ┌──────────────────┐      ┌──────────────────┐
│ Title             │      │ + Add Candidate    │      │ Upload CSV of     │
│ [______________]  │      │  Name, Party, Bio  │      │ wallet addresses  │
│ Description        │      │  [Upload Photo]    │      │ or paste list     │
│ [______________]  │      │                     │      │                    │
│ Start / End time   │      │ Candidate list:     │      │ [___________]     │
│ [___] → [___]      │      │  • Alice Johnson    │      │  0x.. 0x.. 0x..    │
│                    │      │  • Bob Martinez     │      │                    │
│        [ Next → ]  │      │        [ Next → ]  │      │  [ Deploy & Create]│
└──────────────────┘      └──────────────────┘      └──────────────────┘
     (writes DRAFT to        (calls addCandidate()      (calls createElection()
      Postgres)               on-chain per candidate)     + registerVoter() on-chain,
                                                            then activateElection())
```

## 7. Vote Verification Page (public, no login required)

```
┌────────────────────────────────────────────────────────────┐
│  Verify a Vote                                                │
│                                                                │
│  Transaction hash:  [ 0x8f2a...c19d              ] [Verify]  │
│                                                                │
│  ✅ Transaction confirmed on Sepolia                           │
│     Block: 5,812,204   Confirmations: 41                      │
│     This proves a vote transaction was mined — the platform   │
│     never records which candidate the wallet chose.           │
└────────────────────────────────────────────────────────────┘
```

## Design Tokens (Tailwind)

- **Primary:** Indigo 600 (`#4f46e5`) — CTAs, active states
- **Success:** Emerald 500 — confirmations, turnout bars
- **Neutral surface:** Slate 50/100/200 — cards, borders
- **Font:** Inter / system-ui, `text-slate-900` body, `text-slate-500` secondary
- **Radius:** `rounded-xl` / `rounded-2xl` for cards — soft, trustworthy feel
- **Motion:** subtle `hover:-translate-y-0.5` lift on cards, no aggressive animation (this is a civic-trust product, not a game)
