import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  Layers,
  ShieldAlert,
} from "lucide-react";
import { shortAddr } from "@/lib/format";
import type { ProofData } from "@/types/clearmux";

export function LifecycleTimeline({ proof }: { proof: ProofData }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <Layers className="w-5 h-5 text-emerald-400" />
          Verified Live Stellar Testnet Execution Trail
        </h2>
        <span className="text-xs text-slate-400 mono">
          {new Date(proof.generatedAt).toLocaleString()}
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#0c111d] border border-slate-800 p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-200">
              Step 1 · Supplier Registers
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <h3 className="font-semibold text-white">
            Poseidon2 Fingerprint Anchored
          </h3>
          <p className="text-xs text-slate-400">
            Supplier commits the 32-byte BN254 Poseidon2 digest via{" "}
            <span className="mono text-slate-200">register_invoice</span> with a
            90-day persistent ledger TTL.
          </p>
          <a
            href={proof.transactions.register.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs mono text-emerald-400 hover:underline"
          >
            Tx {shortAddr(proof.transactions.register.hash, 10, 8)} (Ledger{" "}
            {proof.transactions.register.ledger})
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="rounded-2xl bg-[#0c111d] border border-slate-800 p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-200">
              Step 2 · Buyer Attests
            </span>
            <FileCheck2 className="w-4 h-4 text-emerald-400" />
          </div>
          <h3 className="font-semibold text-white">
            Buyer Confirms Payable Obligation
          </h3>
          <p className="text-xs text-slate-400">
            Buyer signs <span className="mono text-slate-200">attest_invoice</span>{" "}
            to eliminate phantom-invoice fraud before any lender advances funds.
          </p>
          <a
            href={proof.transactions.attest.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs mono text-emerald-400 hover:underline"
          >
            Tx {shortAddr(proof.transactions.attest.hash, 10, 8)} (Ledger{" "}
            {proof.transactions.attest.ledger})
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="rounded-2xl bg-[#0c111d] border border-emerald-500/30 p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
              Step 3A · Lender A Wins Atomically
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <h3 className="font-semibold text-white">
            Advances {proof.invoiceDemo.advanceAXlm} XLM &amp; Gets{" "}
            <span className="mono text-amber-300">
              mux_id={proof.invoiceDemo.repaymentMuxId}
            </span>
          </h3>
          <p className="text-xs text-slate-400">
            Atomic SAC transfer to Supplier + salted Poseidon2 terms commitment
            recorded on-chain.
          </p>
          <a
            href={proof.transactions.financeByLenderA.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs mono text-emerald-400 hover:underline"
          >
            Tx {shortAddr(proof.transactions.financeByLenderA.hash, 10, 8)}{" "}
            (Ledger {proof.transactions.financeByLenderA.ledger})
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="rounded-2xl bg-[#160b10] border border-rose-500/40 p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300">
              Step 3B · Lender B Double-Finance Attempt
            </span>
            <ShieldAlert className="w-4 h-4 text-rose-400" />
          </div>
          <h3 className="font-semibold text-rose-200">
            Deterministically Blocked On-Chain
          </h3>
          <p className="text-xs text-rose-200/80 mono bg-rose-950/60 border border-rose-500/20 rounded-lg px-2.5 py-1.5">
            {proof.transactions.doubleFinanceBlockedForLenderB.contractError}
          </p>
          <p className="text-xs text-slate-400">
            Lender B&apos;s funds remain untouched and Lender A&apos;s discount
            rate remains private.
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-gradient-to-r from-[#0c111d] to-[#0b161a] border border-cyan-500/30 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300">
            Step 4 · Protocol 30 W... Muxed Contract Repayment
          </span>
          <h3 className="font-semibold text-white">
            Buyer Settles {proof.invoiceDemo.faceValueXlm} XLM to{" "}
            <span className="mono text-amber-300 text-sm">
              {shortAddr(proof.invoiceDemo.muxedContractAddress, 12, 10)}
            </span>{" "}
            <ArrowRight className="inline w-4 h-4 text-cyan-400 mx-1" /> Routed
            Directly to Lender A
          </h3>
          <p className="text-xs text-slate-400">
            One ClearMux contract routes millions of virtual invoice repayment
            addresses via CAP-0084 <span className="mono">MuxedAddress::address()</span> +{" "}
            <span className="mono">MuxedAddress::id()</span>.
          </p>
        </div>
        <a
          href={proof.transactions.settleViaMuxedContract.explorerUrl}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 hover:bg-cyan-500/25 text-xs mono transition"
        >
          Verify Tx {shortAddr(proof.transactions.settleViaMuxedContract.hash, 8, 6)}
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </section>
  );
}
