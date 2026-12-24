"use client";

import { useEffect, useState } from "react";
import { Activity, ExternalLink, LogOut, ShieldCheck, Wallet } from "lucide-react";
import { shortAddr } from "@/lib/format";
import {
  disconnectStellarWallet,
  openStellarWalletsModal,
} from "@/lib/walletsKit";
import type { WalletState } from "@/types/clearmux";

interface HeaderBarProps {
  contractId: string;
  wallet: WalletState;
  onWalletChange: (w: WalletState) => void;
}

export function HeaderBar({ contractId, wallet, onWalletChange }: HeaderBarProps) {
  const [latestLedger, setLatestLedger] = useState<number | null>(null);
  const [walletNotice, setWalletNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (d.latestLedger) setLatestLedger(Number(d.latestLedger));
      })
      .catch(() => {});
  }, []);

  async function handleConnect() {
    setWalletNotice(null);
    try {
      const w = await openStellarWalletsModal();
      onWalletChange(w);
    } catch (err) {
      setWalletNotice(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleDisconnect() {
    await disconnectStellarWallet();
    onWalletChange({
      connected: false,
      publicKey: null,
      network: null,
      providerName: null,
    });
  }

  return (
    <header className="border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur sticky top-0 z-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold tracking-tight text-white">
                ClearMux
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                Protocol 30 Bell · Testnet
              </span>
              {latestLedger && (
                <span className="hidden md:inline-flex items-center gap-1 text-[11px] mono text-slate-400">
                  <Activity className="w-3 h-3 text-emerald-400" />#{latestLedger}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 hidden sm:block">
              Private Invoice Uniqueness Registry &amp; Muxed Repayment Router
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {wallet.connected && wallet.publicKey ? (
            <div className="flex items-center gap-1.5">
              <span className="text-xs px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-200 mono flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-cyan-400" />
                {shortAddr(wallet.publicKey, 5, 4)}
              </span>
              <button
                type="button"
                onClick={handleDisconnect}
                className="p-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-slate-400 hover:text-rose-300 cursor-pointer"
                title="Disconnect wallet"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              className="text-xs px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300 transition flex items-center gap-1.5 cursor-pointer"
            >
              <Wallet className="w-3.5 h-3.5 text-cyan-400" />
              <span>Stellar Wallets Kit</span>
            </button>
          )}

          <a
            href={`https://lab.stellar.org/r/testnet/contract/${contractId}`}
            target="_blank"
            rel="noreferrer"
            className="mono text-xs px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300 transition flex items-center gap-1.5"
          >
            <span>{shortAddr(contractId, 5, 5)}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
      {walletNotice && (
        <div className="bg-amber-950/70 border-t border-amber-500/30 px-4 py-1.5 text-center text-xs text-amber-200">
          {walletNotice}
        </div>
      )}
    </header>
  );
}
