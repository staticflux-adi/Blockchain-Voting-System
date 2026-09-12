"use client";

import { useCallback, useEffect, useState } from "react";
import { BrowserProvider } from "ethers";
import api from "@/lib/api";

interface WalletState {
  address: string | null;
  chainId: number | null;
  isConnecting: boolean;
  isAuthenticated: boolean;
}

const SEPOLIA_CHAIN_ID = 11155111;

export function useWallet() {
  const [state, setState] = useState<WalletState>({
    address: null,
    chainId: null,
    isConnecting: false,
    isAuthenticated: false,
  });

  useEffect(() => {
    const token = localStorage.getItem("chainvote_token");
    const address = localStorage.getItem("chainvote_address");
    if (token && address) {
      setState((s) => ({ ...s, address, isAuthenticated: true }));
    }
  }, []);

  const connectAndAuthenticate = useCallback(async () => {
    if (!window.ethereum) {
      throw new Error("MetaMask not detected. Please install it to continue.");
    }

    setState((s) => ({ ...s, isConnecting: true }));
    try {
      const provider = new BrowserProvider(window.ethereum);
      const accounts = await provider.send("eth_requestAccounts", []);
      const address = accounts[0];
      const network = await provider.getNetwork();

      if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
        await switchToSepolia();
      }

      // 1) Request nonce-embedded message from backend
      const { data: nonceRes } = await api.get(`/auth/nonce`, { params: { walletAddress: address } });
      const { message } = nonceRes.data;

      // 2) Sign it with MetaMask (no gas, no on-chain tx)
      const signer = await provider.getSigner();
      const signature = await signer.signMessage(message);

      // 3) Backend verifies signature, returns JWT
      const { data: verifyRes } = await api.post("/auth/verify", { walletAddress: address, signature });
      const { token } = verifyRes.data;

      localStorage.setItem("chainvote_token", token);
      localStorage.setItem("chainvote_address", address);

      setState({
        address,
        chainId: Number(network.chainId),
        isConnecting: false,
        isAuthenticated: true,
      });

      return { address, token };
    } catch (err) {
      setState((s) => ({ ...s, isConnecting: false }));
      throw err;
    }
  }, []);

  const disconnect = useCallback(() => {
    localStorage.removeItem("chainvote_token");
    localStorage.removeItem("chainvote_address");
    setState({ address: null, chainId: null, isConnecting: false, isAuthenticated: false });
  }, []);

  return { ...state, connectAndAuthenticate, disconnect };
}

async function switchToSepolia() {
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0xaa36a7" }], // 11155111 in hex
    });
  } catch (switchError: any) {
    if (switchError.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: "0xaa36a7",
            chainName: "Sepolia Test Network",
            nativeCurrency: { name: "SepoliaETH", symbol: "ETH", decimals: 18 },
            rpcUrls: ["https://sepolia.infura.io/v3/"],
            blockExplorerUrls: ["https://sepolia.etherscan.io"],
          },
        ],
      });
    } else {
      throw switchError;
    }
  }
}
