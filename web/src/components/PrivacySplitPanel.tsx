import { EyeOff, Lock } from "lucide-react";
import type { ProofData } from "@/types/clearmux";

export function PrivacySplitPanel({ proof }: { proof: ProofData }) {
  return (
    <section className="grid md:grid-cols-2 gap-4">
      <div className="rounded-2xl bg-[#0c111d] border border-slate-800 p-5">
        <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold uppercase tracking-wider mb-3">
          <EyeOff className="w-4 h-4" />
          Kept Strictly Off-Chain (Zero Contract Storage)
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between py-1.5 border-b border-slate-800/70">
            <span className="text-slate-400">Invoice Number</span>
            <span className="mono text-slate-100">
              {proof.invoiceDemo.offChainRef}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-800/70">
            <span className="text-slate-400">Buyer Entity Name</span>
            <span className="mono text-slate-100">
              {proof.invoiceDemo.buyerEntity}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-800/70">
            <span className="text-slate-400">Invoice Face Value</span>
            <span className="mono text-slate-100">
              {proof.invoiceDemo.faceValueXlm} XLM
            </span>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-slate-400">Lender A Private Discount</span>
            <span className="mono text-slate-100">
              {proof.invoiceDemo.advanceAXlm} XLM ({proof.invoiceDemo.feeBpsA} bps)
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-[#0c111d] border border-emerald-500/25 p-5">
        <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold uppercase tracking-wider mb-3">
          <Lock className="w-4 h-4" />
          Committed On-Chain (Stellar Protocol 25 + 30)
        </div>
        <div className="space-y-2 text-sm">
          <div className="py-1.5 border-b border-slate-800/70">
            <div className="text-xs text-slate-400 mb-0.5">
              BN254 Poseidon2 Invoice Fingerprint
            </div>
            <div className="mono text-xs text-emerald-300 break-all">
              {proof.invoiceDemo.poseidon2Fingerprint}
            </div>
          </div>
          <div className="py-1.5 border-b border-slate-800/70">
            <div className="text-xs text-slate-400 mb-0.5">
              Salted Poseidon2 Terms Commitment
            </div>
            <div className="mono text-xs text-cyan-300 break-all">
              {proof.invoiceDemo.termsCommitmentA}
            </div>
          </div>
          <div className="py-1.5">
            <div className="text-xs text-slate-400 mb-0.5">
              Protocol 30 Muxed Contract Address (mux_id ={" "}
              {proof.invoiceDemo.repaymentMuxId})
            </div>
            <div className="mono text-xs text-amber-300 break-all">
              {proof.invoiceDemo.muxedContractAddress}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
