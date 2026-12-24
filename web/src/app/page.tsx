"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import initialProof from "@/data/testnet-proof.json";
import { AuditorDisclosurePanel } from "@/components/AuditorDisclosurePanel";
import { FooterBar } from "@/components/FooterBar";
import { FxOracleAndEventsPanel } from "@/components/FxOracleAndEventsPanel";
import { HeaderBar } from "@/components/HeaderBar";
import { LifecycleTimeline } from "@/components/LifecycleTimeline";
import { LiveDemoRunnerCard } from "@/components/LiveDemoRunnerCard";
import { McpIntegrationCard } from "@/components/McpIntegrationCard";
import { MuxedAddressWorkbench } from "@/components/MuxedAddressWorkbench";
import { PrivacySplitPanel } from "@/components/PrivacySplitPanel";
import { RpcInspectorPanel } from "@/components/RpcInspectorPanel";
import { StatsGrid } from "@/components/StatsGrid";
import { WalletSignPanel } from "@/components/WalletSignPanel";
import type { ProofData, RegistryStats, WalletState } from "@/types/clearmux";

export default function ClearMuxPage() {
  const [proof, setProof] = useState<ProofData>(initialProof as ProofData);
  const [liveStats, setLiveStats] = useState<RegistryStats>(
    initialProof.registryStats
  );
  const [wallet, setWallet] = useState<WalletState>({
    connected: false,
    publicKey: null,
    network: null,
    providerName: null,
  });

  useEffect(() => {
    fetch("/api/inspect")
      .then((r) => r.json())
      .then((d) => {
        if (d.stats) setLiveStats(d.stats);
      })
      .catch(() => {});
  }, []);

  function handleNewProof(next: ProofData) {
    setProof(next);
    if (next.registryStats) setLiveStats(next.registryStats);
  }

  return (
    <div className="min-h-screen bg-[#06080d] text-slate-100 flex flex-col">
      <HeaderBar
        contractId={proof.contractId}
        wallet={wallet}
        onWalletChange={setWallet}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10 flex-1 w-full">
        <section className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs text-cyan-300 bg-cyan-500/10 border border-cyan-500/20 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                Protocol 25 Poseidon2 · Protocol 30 W... Muxed · Reflector SEP-40
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
              Finance every SME invoice{" "}
              <span className="text-emerald-400">strictly once</span> — without
              exposing any lender&apos;s deal book.
            </h1>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
              Double-financed invoices caused multi-billion-dollar collapses
              (First Brands, Tricolor) and lock emerging-market suppliers out of
              working capital. ClearMux commits each invoice via{" "}
              <strong className="text-white">
                Protocol 25&apos;s native BN254 Poseidon2 host function
              </strong>
              , guards cross-currency receivables with{" "}
              <strong className="text-white">Reflector SEP-40 FX Oracles</strong>
              , and routes buyer repayments through one contract using{" "}
              <strong className="text-white">
                Protocol 30 Muxed Contract Addresses (
                <span className="mono">W...</span>)
              </strong>
              .
            </p>

            <StatsGrid stats={liveStats} />
          </div>

          <div className="lg:col-span-5">
            <LiveDemoRunnerCard onNewProof={handleNewProof} />
          </div>
        </section>

        <WalletSignPanel
          wallet={wallet}
          contractId={proof.contractId}
          rpcUrl={proof.rpcUrl}
          defaultBuyer={proof.actors.buyer}
        />

        <PrivacySplitPanel proof={proof} />
        <LifecycleTimeline proof={proof} />
        <FxOracleAndEventsPanel refreshKey={proof.generatedAt} />
        <AuditorDisclosurePanel proof={proof} />
        <MuxedAddressWorkbench
          defaultContractId={proof.contractId}
          defaultMuxId={proof.invoiceDemo.repaymentMuxId}
        />
        <RpcInspectorPanel
          defaultQuery={proof.invoiceDemo.muxedContractAddress}
          onStatsRefresh={setLiveStats}
        />
        <McpIntegrationCard />
      </main>

      <FooterBar contractId={proof.contractId} />
    </div>
  );
}
