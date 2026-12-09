import { BrowserProvider, type JsonRpcSigner } from "ethers";

/**
 * MetaMask helpers used in exactly two moments: linking a wallet in Settings, and confirming a vote.
 * Nothing here stores anything; the linked address lives on the user's account (server side).
 */

export const SEPOLIA_CHAIN_ID = 11155111;

export class WalletUnavailableError extends Error {
  constructor() {
    super("A browser wallet (MetaMask) is required for this step. Install it and refresh the page.");
    this.name = "WalletUnavailableError";
  }
}

export function hasBrowserWallet(): boolean {
  return typeof window !== "undefined" && Boolean(window.ethereum);
}

async function switchToSepolia(): Promise<void> {
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0xaa36a7" }] });
  } catch (err) {
    const code = (err as { code?: number }).code;
    if (code !== 4902) throw err; // 4902 = the network is not added to the wallet yet
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: "0xaa36a7",
          chainName: "Sepolia Test Network",
          nativeCurrency: { name: "SepoliaETH", symbol: "ETH", decimals: 18 },
          rpcUrls: ["https://rpc.sepolia.org"],
          blockExplorerUrls: ["https://sepolia.etherscan.io"],
        },
      ],
    });
  }
}

/** Asks the wallet for an account (shows its connect prompt) and makes sure it is on Sepolia. */
export async function requestWalletSigner(): Promise<{ address: string; signer: JsonRpcSigner }> {
  if (!hasBrowserWallet()) throw new WalletUnavailableError();
  const provider = new BrowserProvider(window.ethereum);
  const accounts: string[] = await provider.send("eth_requestAccounts", []);
  if (!accounts[0]) throw new Error("No wallet account was selected.");

  const network = await provider.getNetwork();
  if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) await switchToSepolia();

  // A network switch invalidates the provider, so build a fresh one.
  const fresh = new BrowserProvider(window.ethereum);
  const signer = await fresh.getSigner();
  return { address: await signer.getAddress(), signer };
}
