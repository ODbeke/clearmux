"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  FileCheck2,
  Layers,
  Loader2,
  Lock,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import initialProof from "@/data/testnet-proof.json";

type ProofData = typeof initialProof;

type InspectResult = {
  contractId: string;
  stats: {
    totalRegistered: number;
    totalAttested: number;
    totalFinanced: number;
    totalSettled: number;
  };
  decodedMux: { contractId: string; muxId: number } | null;
  record: {
    fingerprint: string | null;
    supplier: string | null;
    buyer: string | null;
    status: string;
    statusCode: number;
    dueDate: number;
    lender: string | null;
    termsCommitment: string | null;
    repaymentMuxId: number;
    muxedContractAddress: string | null;
  } | null;
  error?: string;
};

function shortAddr(s: string, head = 8, tail = 6) {
  if (!s || s.length <= head + tail + 3) return s;
  return `${s.slice(0, head)}...${s.slice(-tail)}`;
}

export default function ClearMuxPage() {
  const [proof, setProof] = useState<ProofData>(initialProof);
  const [liveStats, setLiveStats] = useState(initialProof.registryStats);

  // Live Testnet runner form
  const [invoiceNumber, setInvoiceNumber] = useState("INV-NG-2026-4410");
  const [buyerEntity, setBuyerEntity] = useState("LAGOS-AGRO-DISTRIBUTORS-LTD");
  const [faceValueXlm, setFaceValueXlm] = useState("100");
  const [feeBpsA, setFeeBpsA] = useState("500");
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);

  // On-chain inspector
  const [inspectQuery, setInspectQuery] = useState(
    initialProof.invoiceDemo.muxedContractAddress
  );
  const [inspecting, setInspecting] = useState(false);
  const [inspectResult, setInspectResult] = useState<InspectResult | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/inspect")
      .then((r) => r.json())
      .then((d) => {
        if (d.stats) setLiveStats(d.stats);
      })
      .catch(() => {});
  }, []);

  async function handleRunLiveDemo(e: React.FormEvent) {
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
      setProof(data);
      if (data.registryStats) setLiveStats(data.registryStats);
      setInspectQuery(data.invoiceDemo.muxedContractAddress);
      setInvoiceNumber(`INV-NG-2026-${Math.floor(1000 + Math.random() * 9000)}`);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  async function handleInspect(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setInspecting(true);
    setInspectError(null);
    try {
      const res = await fetch(
        `/api/inspect?query=${encodeURIComponent(inspectQuery.trim())}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "RPC lookup failed");
      setInspectResult(data);
      if (data.stats) setLiveStats(data.stats);
    } catch (err) {
      setInspectError(err instanceof Error ? err.message : String(err));
      setInspectResult(null);
    } finally {
      setInspecting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#06080d] text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-slate-800/80 bg-[#090d16]/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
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
                  Protocol 30 Bell · Testnet Live
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">
                Private Invoice Uniqueness Registry &amp; Muxed Repayment Router
              </p>
            </div>
          </div>

          <a
            href={`https://lab.stellar.org/r/testnet/contract/${proof.contractId}`}
            target="_blank"
            rel="noreferrer"
            className="mono text-xs px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700/80 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300 transition flex items-center gap-1.5"
          >
            <span>{shortAddr(proof.contractId, 6, 6)}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Hero */}
        <section className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Protocol 25 BN254 Poseidon2 + Protocol 30 W... Muxed Contracts</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              Finance every SME invoice{" "}
              <span className="text-emerald-400">strictly once</span> — without
              exposing any lender&apos;s deal book.
            </h1>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Double-financed invoices caused multi-billion-dollar collapses
              (First Brands, Tricolor) and starve emerging-market suppliers of
              working capital. ClearMux commits each invoice via{" "}
              <strong className="text-white">
                Protocol 25&apos;s native BN254 Poseidon2 host function
              </strong>{" "}
              so competing lenders get an instant{" "}
              <span className="mono text-rose-300">AlreadyFinanced</span> proof
              without seeing amounts or discount rates, and routes buyer
              repayments through a single contract using{" "}
              <strong className="text-white">
                Protocol 30 Muxed Contract Addresses (<span className="mono">W...</span>)
              </strong>
              .
            </p>

            {/* Live On-Chain Stats Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {[
                { label: "Registered", val: liveStats.totalRegistered },
                { label: "Buyer Attested", val: liveStats.totalAttested },
                { label: "Financed", val: liveStats.totalFinanced },
                { label: "Settled via W...", val: liveStats.totalSettled },
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl bg-slate-900/70 border border-slate-800 px-4 py-3"
                >
                  <div className="text-2xl font-semibold text-white mono">
                    {s.val}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Live Testnet Runner */}
          <div className="lg:col-span-5 rounded-2xl bg-[#0c111d] border border-slate-800 p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Play className="w-4 h-4 text-emerald-400" />
                  Run Live 4-Party Testnet Proof
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Funds 4 fresh Friendbot accounts &amp; executes real Soroban txs.
                </p>
              </div>
            </div>

            <form onSubmit={handleRunLiveDemo} className="space-y-3">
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
        </section>

        {/* Privacy Comparison: Off-Chain vs On-Chain */}
        <section className="grid md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#0c111d] border border-slate-800 p-5">
            <div className="flex items-center gap-2 text-amber-300 text-xs font-semibold uppercase tracking-wider mb-3">
              <EyeOff className="w-4 h-4" />
              Kept Strictly Off-Chain (Never Stored in Contract)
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

        {/* 4-Step Verified Lifecycle */}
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
            {/* Step 1 */}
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
                Supplier commits the 32-byte BN254 Poseidon2 digest on-chain via{" "}
                <span className="mono text-slate-200">register_invoice</span>.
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

            {/* Step 2 */}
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
                to prevent fake-invoice financing before any lender advances funds.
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

            {/* Step 3A vs 3B */}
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
                Atomic SAC transfer to Supplier + salted Poseidon2 terms
                commitment stored on-chain.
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
                Lender B&apos;s funds never move and Lender A&apos;s discount rate
                remains hidden.
              </p>
            </div>
          </div>

          {/* Step 4 Full Width */}
          <div className="rounded-2xl bg-gradient-to-r from-[#0c111d] to-[#0b161a] border border-cyan-500/30 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300">
                  Step 4 · Protocol 30 W... Muxed Contract Repayment
                </span>
              </div>
              <h3 className="font-semibold text-white">
                Buyer Settles {proof.invoiceDemo.faceValueXlm} XLM to{" "}
                <span className="mono text-amber-300 text-sm">
                  {shortAddr(proof.invoiceDemo.muxedContractAddress, 12, 10)}
                </span>{" "}
                <ArrowRight className="inline w-4 h-4 text-cyan-400 mx-1" />{" "}
                Routed Directly to Lender A
              </h3>
              <p className="text-xs text-slate-400">
                One ClearMux contract supports millions of virtual invoice
                repayment addresses via CAP-0084 <span className="mono">MuxedAddress::address()</span> +{" "}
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

        {/* Live Testnet RPC Inspector */}
        <section className="rounded-2xl bg-[#0c111d] border border-slate-800 p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-emerald-400" />
              Live Stellar Testnet RPC Inspector &amp; Protocol 30{" "}
              <span className="mono text-amber-300">W...</span> Decoder
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Query the live contract directly on{" "}
              <span className="mono">soroban-testnet.stellar.org</span> using any{" "}
              <span className="mono">W...</span> muxed contract address,{" "}
              <span className="mono">mux_id</span> (e.g. <span className="mono">100001</span>), or
              64-hex Poseidon2 fingerprint.
            </p>
          </div>

          <form onSubmit={handleInspect} className="flex flex-col sm:flex-row gap-2">
            <input
              value={inspectQuery}
              onChange={(e) => setInspectQuery(e.target.value)}
              placeholder="Paste W... muxed contract address, mux_id (100001), or 0x... fingerprint"
              className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs mono text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={inspecting}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
            >
              {inspecting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              Query Live RPC
            </button>
          </form>

          {inspectError && (
            <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3">
              {inspectError}
            </div>
          )}

          {inspectResult && (
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3 text-xs mono">
              {inspectResult.decodedMux && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200">
                  Protocol 30 Decoded W... -&gt; Base Contract:{" "}
                  <span className="text-white">{inspectResult.decodedMux.contractId}</span>{" "}
                  | mux_id: <span className="text-white">{inspectResult.decodedMux.muxId}</span>
                </div>
              )}
              {inspectResult.record ? (
                <pre className="text-emerald-300 overflow-x-auto leading-relaxed">
                  {JSON.stringify(inspectResult.record, null, 2)}
                </pre>
              ) : (
                <div className="text-slate-400">
                  No invoice record found on-chain for that query.
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
