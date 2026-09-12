"use client";

import { useWallet } from "@/hooks/useWallet";
import { Wallet, Loader2, LogOut } from "lucide-react";
import { toast } from "sonner";

export function WalletConnectButton() {
  const { address, isConnecting, isAuthenticated, connectAndAuthenticate, disconnect } = useWallet();

  const handleConnect = async () => {
    try {
      await connectAndAuthenticate();
      toast.success("Wallet connected & verified");
    } catch (err: any) {
      toast.error(err.message || "Failed to connect wallet");
    }
  };

  if (isAuthenticated && address) {
    return (
      <div className="flex items-center gap-3 rounded-full bg-slate-800 px-4 py-2 text-sm text-white">
        <span className="h-2 w-2 rounded-full bg-emerald-400" />
        <span className="font-mono">
          {address.slice(0, 6)}...{address.slice(-4)}
        </span>
        <button
          onClick={disconnect}
          className="ml-1 text-slate-400 hover:text-white transition-colors"
          aria-label="Disconnect wallet"
        >
          <LogOut size={14} />
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={handleConnect}
      disabled={isConnecting}
      className="flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-medium
                 text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isConnecting ? <Loader2 size={16} className="animate-spin" /> : <Wallet size={16} />}
      {isConnecting ? "Connecting..." : "Connect Wallet"}
    </button>
  );
}
