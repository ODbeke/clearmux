"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { shortAddr } from "@/lib/format";
import {
  disconnectStellarWallet,
  openStellarWalletsModal,
} from "@/lib/walletsKit";
import type { WalletState } from "@/types/clearmux";

interface TopNavProps {
  contractId: string;
  wallet?: WalletState;
  onWalletChange?: (w: WalletState) => void;
}

export function TopNav({ contractId, wallet, onWalletChange }: TopNavProps) {
  const pathname = usePathname();
  const [localWallet, setLocalWallet] = useState<WalletState>({
    connected: false,
    publicKey: null,
  });
  const [xlmUsd, setXlmUsd] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeWallet = wallet ?? localWallet;
  const setActiveWallet = onWalletChange ?? setLocalWallet;

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (d.xlmUsd) setXlmUsd(d.xlmUsd);
      })
      .catch(() => {});
  }, []);

  async function handleWalletClick() {
    setNotice(null);
    if (activeWallet.connected) {
      await disconnectStellarWallet();
      setActiveWallet({ connected: false, publicKey: null });
      return;
    }
    try {
      const next = await openStellarWalletsModal();
      setActiveWallet(next);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <header className="bg-[var(--sheet)] border-b border-[var(--rule)] sticky top-0 z-20">
      <div className="max-w-[1040px] mx-auto px-5 h-[56px] flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-[22px] h-[22px] bg-[var(--ink)] text-white mono text-[11px] font-semibold inline-flex items-center justify-center">
              C
            </span>
            <span className="font-semibold tracking-tight text-[15px]">
              ClearMux
            </span>
          </Link>

          <nav className="flex items-center gap-5 text-[14px]">
            <Link
              href="/"
              className={
                pathname === "/"
                  ? "text-[var(--ink)] font-medium underline underline-offset-8 decoration-2"
                  : "text-[var(--ink-2)] hover:text-[var(--ink)]"
              }
            >
              Overview
            </Link>
            <Link
              href="/try"
              className={
                pathname === "/try"
                  ? "text-[var(--ink)] font-medium underline underline-offset-8 decoration-2"
                  : "text-[var(--ink-2)] hover:text-[var(--ink)]"
              }
            >
              Run live test
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {xlmUsd && (
            <span className="hidden md:inline mono text-[11px] text-[var(--ink-3)]">
              Testnet · XLM ${xlmUsd}
            </span>
          )}
          <a
            href={`https://lab.stellar.org/r/testnet/contract/${contractId}`}
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline text-[13px] text-[var(--ink-2)] hover:text-[var(--ink)] underline underline-offset-4"
          >
            Contract ↗
          </a>
          <button
            type="button"
            onClick={handleWalletClick}
            className="text-[13px] px-3 py-1.5 border border-[var(--ink)] bg-[var(--sheet)] hover:bg-[var(--sheet-2)] cursor-pointer transition-colors"
          >
            {activeWallet.connected && activeWallet.publicKey
              ? `${shortAddr(activeWallet.publicKey, 4, 4)} · Disconnect`
              : "Connect wallet"}
          </button>
        </div>
      </div>

      {notice && (
        <div className="border-t border-[var(--rule)] bg-[var(--sheet-2)] px-5 py-1.5 text-center text-[12px] text-[var(--ink-2)]">
          {notice}
        </div>
      )}
    </header>
  );
}
