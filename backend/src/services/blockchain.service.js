const { ethers } = require("ethers");
const factoryAbi = require("../config/contract-abi/ElectionFactory.json");
const electionAbi = require("../config/contract-abi/Election.json");

const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);

function getFactoryContract() {
  return new ethers.Contract(process.env.FACTORY_CONTRACT_ADDRESS, factoryAbi, provider);
}

function getElectionContract(address) {
  return new ethers.Contract(address, electionAbi, provider);
}

/// Read-only helper: full on-chain snapshot for a given election, used to
/// hydrate/validate what's cached in Postgres and to serve verification requests.
async function getElectionOnChainState(address) {
  const contract = getElectionContract(address);
  const [meta, candidates] = await Promise.all([
    contract.getElectionMeta(),
    contract.getResults(),
  ]);

  return {
    title: meta._title,
    description: meta._description,
    startTime: Number(meta._startTime),
    endTime: Number(meta._endTime),
    state: ["CREATED", "ACTIVE", "ENDED"][Number(meta._state)],
    totalVotesCast: Number(meta._totalVotesCast),
    totalRegistered: Number(meta._totalRegistered),
    candidates: candidates.map((c) => ({
      id: Number(c.id),
      name: c.name,
      ipfsHash: c.ipfsHash,
      voteCount: Number(c.voteCount),
    })),
  };
}

async function verifyVoteTransaction(txHash) {
  const receipt = await provider.getTransactionReceipt(txHash);
  if (!receipt) return { found: false };

  return {
    found: true,
    status: receipt.status === 1 ? "SUCCESS" : "FAILED",
    blockNumber: receipt.blockNumber,
    confirmations: await receipt.confirmations(),
    from: receipt.from,
    to: receipt.to,
  };
}

async function isWalletEligible(electionAddress, walletAddress) {
  const contract = getElectionContract(electionAddress);
  return contract.isEligible(walletAddress);
}

module.exports = {
  provider,
  getFactoryContract,
  getElectionContract,
  getElectionOnChainState,
  verifyVoteTransaction,
  isWalletEligible,
};
