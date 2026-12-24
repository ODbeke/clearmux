"use client";

import { useState } from "react";
import { Loader2, Play } from "lucide-react";
import type { ProofData } from "@/types/clearmux";

interface LiveDemoRunnerCardProps {
  onNewProof: (proof: ProofData) => void;
}

export function LiveDemoRunnerCard({ onNewProof }: LiveDemoRunnerCardProps) {
  const [invoiceNumber, setInvoiceNumber] = useState("INV-NG-2026-4410");
  const [buyerEntity, setBuyerEntity] = useState("LAGOS-AGRO-DISTRIBUTORS-LTD");
  const [faceValueXlm, setFaceValueXlm] = useState("100");
  const [feeBpsA, setFeeBpsA] = useState("500");
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setRunning(true);
    setRunError(null);
    try {
      const res = await fetch("/api/run-live-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceNumber,
          buyerEntity,
          faceValueXlm: Number(faceValueXlm),
          feeBpsA: Number(feeBpsA),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Live Testnet run failed");
      onNewProof(data);
      setInvoiceNumber(`INV-NG-2026-${Math.floor(1000 + Math.random() * 9000)}`);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="rounded-2xl bg-[#0c111d] border border-slate-800 p-5 shadow-2xl">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <Play className="w-4 h-4 text-emerald-400" />
          Run Live 4-Party Testnet Proof
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Funds 4 ephemeral Friendbot wallets &amp; executes real Protocol 30 txs.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Private Invoice Ref (kept off-chain)
          </label>
          <input
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm mono text-slate-100 focus:outline-none focus:border-emerald-500"
            required
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Buyer Counterparty Ref (kept off-chain)
          </label>
          <input
            value={buyerEntity}
            onChange={(e) => setBuyerEntity(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm mono text-slate-100 focus:outline-none focus:border-emerald-500"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Face Value (XLM)
            </label>
            <input
              type="number"
              min={10}
              max={500}
              value={faceValueXlm}
              onChange={(e) => setFaceValueXlm(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm mono text-slate-100 focus:outline-none focus:border-emerald-500"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Lender A Discount (bps)
            </label>
            <input
              type="number"
              min={50}
              max={2500}
              value={feeBpsA}
              onChange={(e) => setFeeBpsA(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-sm mono text-slate-100 focus:outline-none focus:border-emerald-500"
              required
            />
          </div>
        </div>

        {runError && (
          <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-2.5">
            {runError}
          </div>
        )}

        <button
          type="submit"
          disabled={running}
          className="w-full mt-1 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
        >
          {running ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Executing 4 Testnet Txs (~25s)...
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              Execute Live on Stellar Testnet
            </>
          )}
        </button>
      </form>
    </div>
  );
}
