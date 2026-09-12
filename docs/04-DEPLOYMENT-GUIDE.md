# Deployment Guide

## 1. Overview

| Component | Host | Notes |
|---|---|---|
| Smart contracts | Ethereum Sepolia Testnet | Deployed once via Hardhat, verified on Etherscan |
| Frontend | Vercel | Next.js, auto-deploy on push to `main` |
| Backend API | Render | Dockerized Express service, autoscaled |
| Database | Render PostgreSQL (managed) or Supabase | Daily automated backups |
| IPFS | nft.storage / web3.storage | Free tier sufficient for photos/manifests |

## 2. Smart Contract Deployment

```bash
cd contracts
cp .env.example .env      # SEPOLIA_RPC_URL, PRIVATE_KEY, ETHERSCAN_API_KEY
npm install
npx hardhat compile
npx hardhat test           # must pass before deploying
npx hardhat run scripts/deploy.js --network sepolia
```

This prints the deployed `ElectionFactory` address — save it, you'll need it
in both `backend/.env` (`FACTORY_CONTRACT_ADDRESS`) and
`frontend/.env.local` (`NEXT_PUBLIC_FACTORY_CONTRACT_ADDRESS`).

**Never deploy with a real-funds mainnet key during development.** Use a
dedicated Sepolia-only deployer wallet, funded via a public faucet
(e.g. sepoliafaucet.com).

## 3. Docker (local / self-hosted)

`docker/docker-compose.yml`:
```yaml
version: "3.9"
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: chainvote
      POSTGRES_USER: chainvote
      POSTGRES_PASSWORD: password
    ports: ["5432:5432"]
    volumes: [pgdata:/var/lib/postgresql/data]

  backend:
    build:
      context: ../backend
      dockerfile: ../docker/Dockerfile.backend
    env_file: ../backend/.env
    ports: ["4000:4000"]
    depends_on: [postgres]

  frontend:
    build:
      context: ../frontend
      dockerfile: ../docker/Dockerfile.frontend
    env_file: ../frontend/.env.local
    ports: ["3000:3000"]
    depends_on: [backend]

volumes:
  pgdata:
```

`docker/Dockerfile.backend`:
```dockerfile
FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN npx prisma generate
EXPOSE 4000
CMD ["node", "src/server.js"]
```

`docker/Dockerfile.frontend`:
```dockerfile
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./package.json
EXPOSE 3000
CMD ["npm", "start"]
```

Run everything:
```bash
docker compose -f docker/docker-compose.yml up --build
```

## 4. Backend → Render

1. Push to GitHub, connect the repo in Render as a **Web Service**.
2. Root directory: `backend`. Build command: `npm install && npx prisma generate`.
   Start command: `npx prisma migrate deploy && node src/server.js`.
3. Add a managed **PostgreSQL** instance in Render; copy its internal
   connection string into `DATABASE_URL`.
4. Set all vars from `backend/.env.example` in Render's environment settings
   (never commit real secrets).
5. Enable **auto-deploy on push** to `main`.

## 5. Frontend → Vercel

1. Import the repo in Vercel, set **root directory** to `frontend`.
2. Framework preset: Next.js (auto-detected).
3. Environment variables:
   - `NEXT_PUBLIC_API_URL=https://<render-backend-url>/api`
   - `NEXT_PUBLIC_FACTORY_CONTRACT_ADDRESS=0x...`
4. Every push to `main` triggers a production deploy; PRs get preview URLs.

## 6. CI/CD — GitHub Actions

`.github/workflows/ci.yml` (lint + test on every PR):
```yaml
name: CI
on: [pull_request]
jobs:
  backend:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: backend } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npm run lint
      - run: npm test

  frontend:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: frontend } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npm run lint
      - run: npm run build
```

`.github/workflows/contracts-ci.yml`:
```yaml
name: Contracts CI
on: [pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: contracts } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npx hardhat compile
      - run: npx hardhat test
      - run: npx hardhat coverage
      - name: Static analysis (Slither)
        uses: crytic/slither-action@v0.4.0
        continue-on-error: true
```

Deploy workflows (`deploy-backend.yml`, `deploy-frontend.yml`) simply trigger
Render/Vercel deploy hooks on push to `main` — both platforms also support
native git-integration auto-deploys, so these are optional belt-and-braces.

## 7. Post-Deploy Checklist

- [ ] Contract verified on Sepolia Etherscan (constructor args match)
- [ ] `FACTORY_CONTRACT_ADDRESS` matches across backend + frontend envs
- [ ] HTTPS enforced (Vercel/Render provide this by default)
- [ ] CORS `FRONTEND_URL` set to the exact production frontend origin
- [ ] Database migrations applied (`prisma migrate deploy`)
- [ ] Event indexer job confirmed running (check `/health` + logs)
- [ ] Rate limits tested (`/api/auth/nonce` should 429 after 15 rapid calls)
