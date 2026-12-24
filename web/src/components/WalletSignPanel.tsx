"use client";

import { useState } from "react";
import { ExternalLink, Loader2, PenTool } from "lucide-react";
import { shortAddr, xlmToStroops } from "@/lib/format";
import { signAndRegisterInvoiceWithWallet } from "@/lib/walletsKit";
import type { WalletState } from "@/types/clearmux";

interface WalletSignPanelProps {
  wallet: WalletState;
  contractId: string;
  rpcUrl: string;
  defaultBuyer: string;
}

export function WalletSignPanel({
  wallet,
  contractId,
  rpcUrl,
  defaultBuyer,
}: WalletSignPanelProps) {
  const [invoiceRef, setInvoiceRef] = useState("INV-WALLET-2026-001");
  const [buyerAddr, setBuyerAddr] = useState(defaultBuyer);
  const [faceXlm, setFaceXlm] = useState("150");
  const [signing, setSigning] = useState(false);
  const [txResult, setTxResult] = useState<{
    hash: string;
    explorerUrl: string;
    fingerprint: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!wallet.connected || !wallet.publicKey) {
    return null;
  }

  async function handleWalletRegister(e: React.FormEvent) {
    e.preventDefault();
    setSigning(true);
    setError(null);
    setTxResult(null);
    try {
      const dueDateUnix = Math.floor(Date.now() / 1000) + 30 * 86400;
      const fpRes = await fetch("/api/compute-commitment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceNumber: invoiceRef,
          buyerEntity: buyerAddr,
          faceValueStroops: xlmToStroops(faceXlm),
          dueDate: dueDateUnix,
        }),
      });
      const fpData = await fpRes.json();
      if (!fpRes.ok) throw new Error(fpData.error || "Poseidon2 compute failed");

      const signed = await signAndRegisterInvoiceWithWallet({
        contractId,
        rpcUrl,
        supplierAddress: wallet.publicKey!,
        buyerAddress: buyerAddr.trim(),
        fingerprintHex: fpData.fingerprint,
        dueDateUnix,
      });

      setTxResult({
        ...signed,
        fingerprint: fpData.fingerprint,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSigning(false);
    }
  }

  return (
    <section className="rounded-2xl bg-[#0b1520] border border-cyan-500/35 p-6 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <PenTool className="w-4 h-4 text-cyan-400" />
          Sign Live Soroban Transaction with Your Connected Wallet (
          <span className="mono text-cyan-300">
            {shortAddr(wallet.publicKey, 6, 4)}
          </span>
          )
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Computes a Protocol 25 BN254 Poseidon2 fingerprint and prompts your
          Stellar Wallets Kit wallet (Varial, MetaMask, xBull, Albedo, LOBSTR)
          to sign <span className="mono text-slate-200">register_invoice</span>{" "}
          on Testnet.
        </p>
      </div>

      <form onSubmit={handleWalletRegister} className="grid sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Private Invoice Ref
          </label>
          <input
            value={invoiceRef}
            onChange={(e) => setInvoiceRef(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs mono text-slate-100"
            required
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs text-slate-400 mb-1">
            Counterparty Buyer Address (G...)
          </label>
          <input
            value={buyerAddr}
            onChange={(e) => setBuyerAddr(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs mono text-slate-100"
            required
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Face Value (XLM)
          </label>
          <input
            type="number"
            min={1}
            value={faceXlm}
            onChange={(e) => setFaceXlm(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs mono text-slate-100"
            required
          />
        </div>

        <div className="sm:col-span-4 flex items-center gap-3">
          <button
            type="submit"
            disabled={signing}
            className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-slate-950 font-semibold text-xs transition flex items-center gap-2 cursor-pointer"
          >
            {signing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Sign &amp; Register Invoice via Wallet
          </button>
          {error && <span className="text-xs text-rose-300">{error}</span>}
        </div>
      </form>

      {txResult && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-xs mono space-y-1 text-emerald-200">
          <div>Fingerprint: {txResult.fingerprint}</div>
          <a
            href={txResult.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-emerald-300 hover:underline"
          >
            Confirmed Tx: {txResult.hash}
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}
    </section>
  );
}
