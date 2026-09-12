<div align="center">

# 🗳️ ChainVote

### Secure & Transparent Blockchain-Based Voting System

A decentralized electronic voting platform that leverages Ethereum smart contracts to provide transparent, tamper-proof, and verifiable elections.

</div>

---

## Overview

ChainVote is a full-stack decentralized voting platform designed to eliminate common challenges in traditional electronic voting systems by utilizing blockchain technology.

The application combines Ethereum smart contracts with a modern web application to ensure secure voter authentication, immutable vote recording, transparent election management, and verifiable election results.

The project demonstrates the integration of Web3 technologies with a scalable full-stack architecture suitable for academic research, hackathons, and portfolio projects.

---

## Key Features

### Voter Portal

- Secure user authentication
- MetaMask wallet integration
- View active elections
- Cast votes on blockchain
- One vote per wallet enforcement
- Real-time election status
- Transaction confirmation
- Transparent result verification

### Election Administration

- Create elections
- Configure election schedule
- Register candidates
- Manage election lifecycle
- Monitor voter participation
- View election analytics
- Publish verified results

---

## Security Features

- Smart contract-based vote validation
- Immutable vote storage
- Wallet signature verification
- JWT authentication
- Protected REST APIs
- Role-based authorization
- Prevention of duplicate voting
- Blockchain transaction verification

---

## Technology Stack

### Frontend

- Next.js
- React
- TypeScript
- Tailwind CSS
- Ethers.js

### Backend

- Node.js
- Express.js
- Prisma ORM
- JWT Authentication

### Blockchain

- Solidity
- Hardhat
- Ethereum
- MetaMask

### Database

- PostgreSQL

### Development Tools

- Docker
- Git
- npm

---

## System Architecture

```
                     ┌──────────────────┐
                     │     Frontend     │
                     │ Next.js + React  │
                     └────────┬─────────┘
                              │
                       REST API │ Web3
                              │
            ┌─────────────────▼─────────────────┐
            │          Backend API              │
            │ Express + Prisma + PostgreSQL     │
            └─────────────────┬─────────────────┘
                              │
                       Ethers.js
                              │
                     ┌────────▼────────┐
                     │ Smart Contracts │
                     │ Solidity        │
                     └────────┬────────┘
                              │
                       Ethereum Network
                              │
                          MetaMask Wallet
```

---

## Project Structure

```
chainvote/

├── contracts/
│   ├── contracts/
│   ├── scripts/
│   ├── test/
│   └── hardhat.config.js
│
├── backend/
│   ├── src/
│   ├── prisma/
│   └── package.json
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── hooks/
│   └── package.json
│
└── docker/
```

---

## Core Workflow

1. User authenticates into the platform.
2. MetaMask connects to the Ethereum network.
3. Administrator creates an election.
4. Smart contract deploys the election on-chain.
5. Eligible voters cast votes.
6. Votes are permanently stored on the blockchain.
7. Election results are verified directly from the smart contract.

---

## Smart Contract Responsibilities

- Election creation
- Candidate registration
- Vote validation
- Duplicate vote prevention
- Vote counting
- Election state management
- Transparent result retrieval

---

## Installation

```bash
git clone https://github.com/yourusername/chainvote.git

cd chainvote
```

Install dependencies

```bash
npm install
```

Run the local blockchain

```bash
npx hardhat node
```

Deploy smart contracts

```bash
npx hardhat run scripts/deploy.js --network localhost
```

Start backend

```bash
cd backend
npm run dev
```

Start frontend

```bash
cd frontend
npm run dev
```

---

## Future Enhancements

- Multi-chain support
- IPFS integration
- Zero-Knowledge Proof voting
- Biometric voter verification
- Mobile application
- DAO governance integration
- Real-time blockchain analytics
- QR-based voter authentication

---

## Learning Outcomes

This project demonstrates practical experience with:

- Blockchain Development
- Smart Contract Engineering
- Full Stack Web Development
- REST API Design
- Authentication & Authorization
- Database Design
- Web3 Integration
- Ethereum Development
- Docker-based Development
- Secure Application Architecture

---
