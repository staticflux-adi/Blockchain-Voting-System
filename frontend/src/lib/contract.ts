import { BrowserProvider, Contract } from "ethers";
import ElectionAbi from "./abi/Election.json";
import ElectionFactoryAbi from "./abi/ElectionFactory.json";

export function getFactoryContract(providerOrSigner: any) {
  return new Contract(
    process.env.NEXT_PUBLIC_FACTORY_CONTRACT_ADDRESS as string,
    ElectionFactoryAbi,
    providerOrSigner
  );
}

export function getElectionContract(address: string, providerOrSigner: any) {
  return new Contract(address, ElectionAbi, providerOrSigner);
}

export async function getBrowserSigner() {
  if (!window.ethereum) throw new Error("MetaMask not detected");
  const provider = new BrowserProvider(window.ethereum);
  return provider.getSigner();
}

/**
 * Casts a vote directly on-chain via the connected wallet. This is the
 * trust-critical path — it does NOT go through the backend. The backend
 * only finds out via the VoteCast event (see backend/src/jobs/eventIndexer.job.js).
 */
export async function castVote(electionAddress: string, candidateId: number) {
  const signer = await getBrowserSigner();
  const contract = getElectionContract(electionAddress, signer);
  const tx = await contract.vote(candidateId);
  const receipt = await tx.wait();
  return { txHash: receipt.hash, blockNumber: receipt.blockNumber };
}

export async function checkHasVoted(electionAddress: string, walletAddress: string) {
  const provider = new BrowserProvider(window.ethereum);
  const contract = getElectionContract(electionAddress, provider);
  return contract.hasVoted(walletAddress);
}
