"use client";

import Link from "next/link";
import { useState } from "react";
import initialProof from "@/data/testnet-proof.json";
import { TopNav } from "@/components/TopNav";
import { shortAddr } from "@/lib/format";
import type { ProofData } from "@/types/clearmux";

export default function OverviewPage() {
  const proof = initialProof as ProofData;
  const [showTech, setShowTech] = useState(false);

  const primaryPct = ((10000 - proof.route.feeBps) / 100).toFixed(0);
  const agencyPct = (proof.route.feeBps / 100).toFixed(0);

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav contractId={proof.contractId} />

      <main className="max-w-[1040px] mx-auto px-5 flex-1 w-full">
        {/* Hero */}
        <section className="pt-16 pb-12 border-b border-[var(--rule)] grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <h1 className="text-[clamp(34px,4.8vw,54px)] font-semibold tracking-[-0.035em] leading-[1.06]">
              Private payment splits, settled in one Stellar transaction.
            </h1>
            <p className="text-[16px] text-[var(--ink-2)] leading-[1.6] max-w-[560px]">
              ClearMux gives every client order its own Stellar payment address.
              When the client pays, funds split straight to your contributor and
              your agency in one step — your fee stays private, price drops are
              blocked, and the same order can never be paid twice.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/try"
                className="bg-[var(--cobalt)] hover:bg-[var(--cobalt-hover)] text-white font-medium text-[14px] px-5 py-2.5 transition-colors"
              >
                Run a live test →
              </Link>
              <a
                href={`https://lab.stellar.org/r/testnet/contract/${proof.contractId}`}
                target="_blank"
                rel="noreferrer"
                className="border border-[var(--ink)] bg-[var(--sheet)] hover:bg-[var(--sheet-2)] text-[var(--ink)] font-medium text-[14px] px-5 py-2.5 transition-colors"
              >
                Inspect contract on Stellar ↗
              </a>
            </div>
          </div>

          {/* Human-readable visual summary of the real verified Testnet payment */}
          <div className="lg:col-span-5 bg-[var(--sheet)] border border-[var(--rule)] border-t-2 border-t-[var(--rule-strong)]">
            <div className="px-5 py-3.5 border-b border-[var(--rule)] bg-[var(--sheet-2)] flex items-center justify-between">
              <span className="text-[13px] font-medium">
                Verified Testnet Payment
              </span>
              <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--ok-bg)] text-[var(--ok)]">
                PAID
              </span>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="text-[12px] text-[var(--ink-3)]">
                    Client paid
                  </div>
                  <div className="text-[28px] font-semibold mono tracking-tight">
                    {proof.route.amountXlm} XLM
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[12px] text-[var(--ink-3)]">Order</div>
                  <div className="text-[13px] mono font-medium">
                    #{proof.route.muxId}
                  </div>
                </div>
              </div>

              <div className="border-t border-[var(--rule)] pt-4 space-y-2.5 text-[14px]">
                <div className="flex justify-between">
                  <span className="text-[var(--ink-2)]">
                    Freelancer ({primaryPct}%)
                  </span>
                  <span className="mono font-medium">
                    +{proof.route.primaryShareXlm} XLM
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-2)]">
                    Agency cut ({agencyPct}% · kept private)
                  </span>
                  <span className="mono font-medium">
                    +{proof.route.feeShareXlm} XLM
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[var(--rule)] text-[13px] text-[var(--ink-3)]">
                  <span>Held by ClearMux</span>
                  <span className="mono">0.00 XLM (non-custodial)</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works — 3 plain columns */}
        <section className="py-12 border-b border-[var(--rule)] grid md:grid-cols-3 gap-8">
          <div className="space-y-1.5">
            <div className="eyebrow">1 · Unique checkout address</div>
            <h2 className="text-[16px] font-semibold">
              No memos to forget
            </h2>
            <p className="text-[14px] text-[var(--ink-2)]">
              One deployed Stellar contract generates a fresh payment address
              for every order automatically, without deploying new contracts per
              client.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="eyebrow">2 · Private revenue split</div>
            <h2 className="text-[16px] font-semibold">
              Your margin stays sealed
            </h2>
            <p className="text-[14px] text-[var(--ink-2)]">
              Before payment, the blockchain only holds a sealed commitment —
              neither your agency cut nor contractor wallets are exposed in
              contract storage.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="eyebrow">3 · Built-in safety guards</div>
            <h2 className="text-[16px] font-semibold">
              Never double-paid or underpaid
            </h2>
            <p className="text-[14px] text-[var(--ink-2)]">
              Paying the same link twice is blocked automatically, live market
              rates guard your USD minimum, and tampering with the split by even
              0.01% fails.
            </p>
          </div>
        </section>

        {/* Live Verifiable Testnet Proof Trail */}
        <section className="py-12 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="eyebrow">Live on Stellar Testnet</div>
              <h2 className="text-[22px] font-semibold tracking-[-0.02em] mt-1">
                Verified transactions already on-chain
              </h2>
            </div>
            <Link
              href="/try"
              className="text-[14px] font-medium text-[var(--cobalt)] hover:underline"
            >
              Run your own live test →
            </Link>
          </div>

          <div className="bg-[var(--sheet)] border border-[var(--rule)] border-t-2 border-t-[var(--rule-strong)] divide-y divide-[var(--rule)]">
            <div className="px-5 py-4 grid sm:grid-cols-12 gap-2 items-center text-[14px]">
              <div className="sm:col-span-3 font-medium">
                1. Created checkout
              </div>
              <div className="sm:col-span-2">
                <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--ok-bg)] text-[var(--ok)]">
                  ALLOWED
                </span>
              </div>
              <div className="sm:col-span-5 text-[var(--ink-2)]">
                Generated order <span className="mono">#{proof.route.muxId}</span>{" "}
                with a sealed {primaryPct}% / {agencyPct}% split and $
                {proof.route.minUsdFloor} XLM floor.
              </div>
              <div className="sm:col-span-2 sm:text-right">
                <a
                  href={proof.checks.openRoute.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[13px] text-[var(--cobalt)] hover:underline"
                >
                  View receipt ↗
                </a>
              </div>
            </div>

            <div className="px-5 py-4 grid sm:grid-cols-12 gap-2 items-center text-[14px]">
              <div className="sm:col-span-3 font-medium">2. Client paid once</div>
              <div className="sm:col-span-2">
                <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--ok-bg)] text-[var(--ok)]">
                  SETTLED
                </span>
              </div>
              <div className="sm:col-span-5 text-[var(--ink-2)]">
                Sent {proof.route.primaryShareXlm} XLM to Freelancer and{" "}
                {proof.route.feeShareXlm} XLM to Agency directly.
              </div>
              <div className="sm:col-span-2 sm:text-right">
                <a
                  href={proof.checks.payMuxedOnce.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[13px] text-[var(--cobalt)] hover:underline"
                >
                  View receipt ↗
                </a>
              </div>
            </div>

            <div className="px-5 py-4 grid sm:grid-cols-12 gap-2 items-center text-[14px]">
              <div className="sm:col-span-3 font-medium">
                3. Client tried paying twice
              </div>
              <div className="sm:col-span-2">
                <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--refuse-bg)] text-[var(--refuse)]">
                  BLOCKED
                </span>
              </div>
              <div className="sm:col-span-5 text-[var(--ink-2)]">
                Refused automatically — this checkout link is already settled.
              </div>
              <div className="sm:col-span-2 sm:text-right text-[13px] text-[var(--ink-3)]">
                No funds moved
              </div>
            </div>

            <div className="px-5 py-4 grid sm:grid-cols-12 gap-2 items-center text-[14px]">
              <div className="sm:col-span-3 font-medium">
                4. Changed cut by 0.01%
              </div>
              <div className="sm:col-span-2">
                <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--refuse-bg)] text-[var(--refuse)]">
                  BLOCKED
                </span>
              </div>
              <div className="sm:col-span-5 text-[var(--ink-2)]">
                Refused automatically — tampered split failed sealed commitment
                check.
              </div>
              <div className="sm:col-span-2 sm:text-right text-[13px] text-[var(--ink-3)]">
                No funds moved
              </div>
            </div>
          </div>

          {/* Collapsible Technical Proof Drawer for Judges */}
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setShowTech((v) => !v)}
              className="text-[13px] text-[var(--ink-2)] hover:text-[var(--ink)] underline underline-offset-4 cursor-pointer"
            >
              {showTech
                ? "Hide technical proof"
                : "Show technical proof (Protocol 30 W... address, Poseidon2 digest, tx hashes)"}
            </button>

            {showTech && (
              <div className="mt-4 bg-[var(--sheet)] border border-[var(--rule)] p-5 space-y-2.5 mono text-[12px]">
                <div className="grid sm:grid-cols-12 gap-1">
                  <span className="sm:col-span-3 text-[var(--ink-3)]">
                    Contract (Protocol 30)
                  </span>
                  <span className="sm:col-span-9 break-all">
                    {proof.contractId}
                  </span>
                </div>
                <div className="grid sm:grid-cols-12 gap-1">
                  <span className="sm:col-span-3 text-[var(--ink-3)]">
                    W... Checkout Address
                  </span>
                  <span className="sm:col-span-9 break-all">
                    {proof.route.muxedAddress}
                  </span>
                </div>
                <div className="grid sm:grid-cols-12 gap-1">
                  <span className="sm:col-span-3 text-[var(--ink-3)]">
                    Poseidon2 Split Digest
                  </span>
                  <span className="sm:col-span-9 break-all">
                    {proof.route.splitCommitment}
                  </span>
                </div>
                <div className="grid sm:grid-cols-12 gap-1">
                  <span className="sm:col-span-3 text-[var(--ink-3)]">
                    Reflector XLM/USD
                  </span>
                  <span className="sm:col-span-9">
                    ${proof.route.liveXlmUsd} (floor ${proof.route.minUsdFloor} ·{" "}
                    {shortAddr(proof.oracleId, 6, 6)})
                  </span>
                </div>
                <div className="grid sm:grid-cols-12 gap-1">
                  <span className="sm:col-span-3 text-[var(--ink-3)]">
                    Open / Settle Txs
                  </span>
                  <span className="sm:col-span-9">
                    <a
                      href={proof.checks.openRoute.explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[var(--cobalt)] hover:underline"
                    >
                      {shortAddr(proof.checks.openRoute.hash, 10, 8)} ↗
                    </a>
                    {" · "}
                    <a
                      href={proof.checks.payMuxedOnce.explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[var(--cobalt)] hover:underline"
                    >
                      {shortAddr(proof.checks.payMuxedOnce.hash, 10, 8)} ↗
                    </a>
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--rule)] bg-[var(--sheet)] py-5 mt-8">
        <div className="max-w-[1040px] mx-auto px-5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[var(--ink-3)]">
          <span>ClearMux · Built on Stellar Protocol 30 Testnet</span>
          <div className="flex items-center gap-5">
            <Link href="/try" className="hover:text-[var(--ink)] underline">
              Run live test
            </Link>
            <a href="/llms.txt" target="_blank" rel="noreferrer" className="hover:text-[var(--ink)] underline">
              llms.txt
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
