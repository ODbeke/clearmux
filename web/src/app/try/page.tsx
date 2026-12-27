"use client";

import Link from "next/link";
import { useState } from "react";
import initialProof from "@/data/testnet-proof.json";
import { TopNav } from "@/components/TopNav";
import { shortAddr, xlmToStroops } from "@/lib/format";
import { signOpenRouteWithWallet } from "@/lib/walletsKit";
import type {
  ProofData,
  SerializedRouteRecord,
  WalletState,
} from "@/types/clearmux";

export default function TryLivePage() {
  const [proof, setProof] = useState<ProofData>(initialProof as ProofData);
  const [hasRunCustom, setHasRunCustom] = useState(false);

  const [projectName, setProjectName] = useState("");
  const [amountXlm, setAmountXlm] = useState("100");
  const [agencyCutPct, setAgencyCutPct] = useState("15");
  const [useCustomWallets, setUseCustomWallets] = useState(false);
  const [primaryWalletInput, setPrimaryWalletInput] = useState("");
  const [agencyWalletInput, setAgencyWalletInput] = useState("");
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);

  const [wallet, setWallet] = useState<WalletState>({
    connected: false,
    publicKey: null,
  });
  const [walletSigning, setWalletSigning] = useState(false);
  const [walletStatus, setWalletStatus] = useState<string | null>(null);

  // Interactive tamper test
  const [tamperCheck, setTamperCheck] = useState<{
    loading: boolean;
    testedPct: string;
    matched: boolean;
  }>({
    loading: false,
    testedPct: ((initialProof.route.feeBps + 1) / 100).toFixed(2),
    matched: false,
  });

  // Lookup any order
  const [lookupInput, setLookupInput] = useState(String(initialProof.route.muxId));
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupRoute, setLookupRoute] = useState<SerializedRouteRecord | null>(
    null
  );
  const [lookupError, setLookupError] = useState<string | null>(null);

  const numAmount = Math.max(Number(amountXlm) || 0, 0);
  const numCut = Math.min(Math.max(Number(agencyCutPct) || 0, 0), 50);
  const agencyShare = ((numAmount * numCut) / 100).toFixed(2);
  const contributorShare = (numAmount - Number(agencyShare)).toFixed(2);

  async function handleRunTest(e: React.FormEvent) {
    e.preventDefault();
    setRunning(true);
    setRunError(null);
    try {
      const feeBps = Math.round(numCut * 100);
      const res = await fetch("/api/run-live-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderLabel: projectName.trim() || "Website redesign",
          amountXlm: numAmount || 100,
          feeBps,
          ...(useCustomWallets && primaryWalletInput.trim()
            ? { primaryRecipient: primaryWalletInput.trim() }
            : {}),
          ...(useCustomWallets && agencyWalletInput.trim()
            ? { feeRecipient: agencyWalletInput.trim() }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Live test failed");
      setProof(data);
      setHasRunCustom(true);
      setLookupInput(String(data.route.muxId));
      setLookupRoute(null);
      setTamperCheck({
        loading: false,
        testedPct: ((data.route.feeBps + 1) / 100).toFixed(2),
        matched: false,
      });
    } catch (err) {
      setRunError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  async function handleTamperToggle(targetBps: number) {
    setTamperCheck((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch("/api/audit-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          muxId: proof.route.muxId,
          primaryRecipient: proof.actors.primaryRecipient,
          feeRecipient: proof.actors.feeRecipient,
          feeBps: targetBps,
          saltHex: proof.route.receiptSalt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setTamperCheck({
        loading: false,
        testedPct: (targetBps / 100).toFixed(2),
        matched: Boolean(data.verified),
      });
    } catch {
      setTamperCheck((prev) => ({ ...prev, loading: false }));
    }
  }

  async function handleWalletOpen() {
    if (!wallet.publicKey) return;
    setWalletSigning(true);
    setWalletStatus(null);
    try {
      const feeBps = Math.round(numCut * 100);
      const commRes = await fetch("/api/compute-commitment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primaryRecipient: wallet.publicKey,
          feeRecipient: proof.actors.feeRecipient,
          feeBps,
        }),
      });
      const commData = await commRes.json();
      if (!commRes.ok) throw new Error(commData.error);

      const signed = await signOpenRouteWithWallet({
        contractId: proof.contractId,
        rpcUrl: proof.rpcUrl,
        tokenId: proof.tokenId,
        merchantAddress: wallet.publicKey,
        amountStroops: xlmToStroops(numAmount || 100),
        splitCommitmentHex: commData.splitCommitment,
        expiresAtUnix: Math.floor(Date.now() / 1000) + 7 * 86400,
      });

      setLookupInput(String(signed.muxId));
      setWalletStatus(
        `Created order #${signed.muxId} from your wallet · Tx ${shortAddr(signed.hash, 8, 6)}`
      );
    } catch (err) {
      setWalletStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setWalletSigning(false);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = lookupInput.trim();
    if (!trimmed) {
      setLookupError("Enter an order number (e.g. 100001) or a Protocol 30 W... address.");
      setLookupRoute(null);
      return;
    }
    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await fetch(
        `/api/inspect?query=${encodeURIComponent(trimmed)}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lookup failed");
      if (!data.route) {
        setLookupRoute(null);
        setLookupError(`Order "${trimmed}" was not found on Stellar Testnet (not opened yet).`);
        return;
      }
      setLookupRoute(data.route);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : String(err));
      setLookupRoute(null);
    } finally {
      setLookupLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav
        contractId={proof.contractId}
        wallet={wallet}
        onWalletChange={setWallet}
      />

      <main className="max-w-[1040px] mx-auto px-5 flex-1 w-full py-12 space-y-12">
        {/* Header */}
        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[var(--rule)] pb-6">
          <div>
            <div className="eyebrow">Live Stellar Testnet Sandbox</div>
            <h1 className="text-[28px] font-semibold tracking-[-0.025em] mt-1">
              Run a live payment split
            </h1>
            <p className="text-[14px] text-[var(--ink-2)] mt-1">
              Uses real Testnet XLM funded automatically — no wallet setup
              required.
            </p>
          </div>
          <Link
            href="/"
            className="text-[13px] text-[var(--ink-2)] hover:text-[var(--ink)] underline underline-offset-4"
          >
            ← Back to overview
          </Link>
        </div>

        {/* Two-column interactive runner */}
        <section className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Form (5 cols) */}
          <div className="lg:col-span-5 bg-[var(--sheet)] border border-[var(--rule)] p-5 space-y-4">
            <div className="bg-[#eff4ff] border border-[var(--cobalt)]/30 text-[#1d3f8a] px-3.5 py-2.5 text-[12.5px] leading-[1.45]">
              <strong className="font-semibold">Testnet Sandbox default:</strong>{" "}
              Auto-funded test wallets are used by default so anyone can run a
              live test and immediately get real, verifiable on-chain Testnet
              transactions without wallet setup.
            </div>

            <form onSubmit={handleRunTest} className="space-y-4">
              <div>
                <label className="block text-[13px] font-medium mb-1">
                  Project or order name
                </label>
                <input
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="e.g. Website redesign, API usage bill, or Font license"
                  className="w-full border border-[var(--rule)] focus:border-[var(--ink)] px-3 py-2 text-[14px] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-medium mb-1">
                    Client pays (XLM)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    value={amountXlm}
                    onChange={(e) => setAmountXlm(e.target.value)}
                    className="w-full border border-[var(--rule)] focus:border-[var(--ink)] px-3 py-2 mono text-[14px] outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium mb-1">
                    Agency cut (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={agencyCutPct}
                    onChange={(e) => setAgencyCutPct(e.target.value)}
                    className="w-full border border-[var(--rule)] focus:border-[var(--ink)] px-3 py-2 mono text-[14px] outline-none"
                    required
                  />
                </div>
              </div>

              <div className="bg-[var(--sheet-2)] border border-[var(--rule)] p-3.5 text-[13px] space-y-1">
                <div className="flex justify-between">
                  <span className="text-[var(--ink-2)]">Freelancer receives</span>
                  <span className="mono font-semibold">{contributorShare} XLM</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-2)]">Agency receives (private)</span>
                  <span className="mono font-semibold">{agencyShare} XLM</span>
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setUseCustomWallets((v) => !v)}
                  className="text-[12.5px] text-[var(--ink-2)] hover:text-[var(--ink)] underline underline-offset-4 cursor-pointer"
                >
                  {useCustomWallets
                    ? "− Hide custom payout wallets (use auto-funded defaults)"
                    : "+ Use custom payout wallet addresses (optional)"}
                </button>

                {useCustomWallets && (
                  <div className="mt-3 space-y-3 border-t border-[var(--rule)] pt-3">
                    <div>
                      <label className="block text-[12px] font-medium mb-1">
                        Freelancer wallet (Stellar Testnet G...)
                      </label>
                      <input
                        value={primaryWalletInput}
                        onChange={(e) => setPrimaryWalletInput(e.target.value)}
                        placeholder="Leave blank to auto-fund a test wallet"
                        className="w-full border border-[var(--rule)] focus:border-[var(--ink)] px-3 py-1.5 mono text-[12px] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-medium mb-1">
                        Agency wallet (Stellar Testnet G...)
                      </label>
                      <input
                        value={agencyWalletInput}
                        onChange={(e) => setAgencyWalletInput(e.target.value)}
                        placeholder="Leave blank to auto-fund a test wallet"
                        className="w-full border border-[var(--rule)] focus:border-[var(--ink)] px-3 py-1.5 mono text-[12px] outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {runError && (
                <div className="bg-[var(--refuse-bg)] border border-[var(--refuse)] text-[var(--refuse)] px-3 py-2 text-[13px]">
                  {runError}
                </div>
              )}

              <button
                type="submit"
                disabled={running}
                className="w-full bg-[var(--cobalt)] hover:bg-[var(--cobalt-hover)] disabled:opacity-55 text-white font-medium text-[14px] py-2.5 px-4 cursor-pointer transition-colors"
              >
                {running
                  ? "Running live on Stellar Testnet (~22s)..."
                  : "Run live test"}
              </button>

              {wallet.connected && (
                <button
                  type="button"
                  disabled={walletSigning}
                  onClick={handleWalletOpen}
                  className="w-full border border-[var(--ink)] bg-[var(--sheet)] hover:bg-[var(--sheet-2)] text-[13px] font-medium py-2 px-4 cursor-pointer"
                >
                  {walletSigning
                    ? "Confirm in your wallet..."
                    : "Or create checkout with connected wallet →"}
                </button>
              )}

              {walletStatus && (
                <div className="text-[12px] mono text-[var(--ink-2)]">
                  {walletStatus}
                </div>
              )}
            </form>
          </div>

          {/* Live Results Panel (7 cols) */}
          <div className="lg:col-span-7 bg-[var(--sheet)] border border-[var(--rule)] border-t-2 border-t-[var(--rule-strong)]">
            <div className="px-5 py-3.5 border-b border-[var(--rule)] bg-[var(--sheet-2)] flex items-center justify-between">
              <span className="text-[13px] font-medium">
                {hasRunCustom ? "Your Live Test Result" : "Latest Verified Run"} · Order #
                {proof.route.muxId}
              </span>
              <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--ok-bg)] text-[var(--ok)]">
                SETTLED
              </span>
            </div>

            <div className="divide-y divide-[var(--rule)] text-[14px]">
              <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="font-medium">1. Checkout created</div>
                  <div className="text-[13px] text-[var(--ink-2)]">
                    Sealed split for {proof.route.amountXlm} XLM · USD floor $
                    {proof.route.minUsdFloor}
                  </div>
                </div>
                <a
                  href={proof.checks.openRoute.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[13px] text-[var(--cobalt)] hover:underline shrink-0"
                >
                  Receipt ↗
                </a>
              </div>

              <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="font-medium">2. Payment split &amp; settled</div>
                  <div className="text-[13px] text-[var(--ink-2)]">
                    +{proof.route.primaryShareXlm} XLM to Freelancer · +
                    {proof.route.feeShareXlm} XLM to Agency
                  </div>
                </div>
                <a
                  href={proof.checks.payMuxedOnce.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[13px] text-[var(--cobalt)] hover:underline shrink-0"
                >
                  Receipt ↗
                </a>
              </div>

              <div className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="font-medium">3. Duplicate payment attempt</div>
                  <div className="text-[13px] text-[var(--ink-2)]">
                    Paying the same checkout link a second time was refused.
                  </div>
                </div>
                <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--refuse-bg)] text-[var(--refuse)] shrink-0">
                  BLOCKED
                </span>
              </div>

              <div className="px-5 py-4 bg-[var(--sheet-2)] space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium">
                      4. Test split integrity ({tamperCheck.testedPct}% cut)
                    </div>
                    <div className="text-[13px] text-[var(--ink-2)]">
                      {tamperCheck.matched
                        ? "Matches the original sealed split on Stellar Testnet."
                        : "Refused — even a 0.01% change breaks the sealed commitment."}
                    </div>
                  </div>
                  <span
                    className={`mono text-[11px] font-semibold px-2 py-0.5 shrink-0 ${
                      tamperCheck.matched
                        ? "bg-[var(--ok-bg)] text-[var(--ok)]"
                        : "bg-[var(--refuse-bg)] text-[var(--refuse)]"
                    }`}
                  >
                    {tamperCheck.matched ? "MATCHED" : "BLOCKED"}
                  </span>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={tamperCheck.loading}
                    onClick={() => handleTamperToggle(proof.route.feeBps)}
                    className="text-[12px] px-3 py-1.5 border border-[var(--rule)] bg-[var(--sheet)] hover:border-[var(--ink)] cursor-pointer"
                  >
                    Check original ({(proof.route.feeBps / 100).toFixed(2)}%)
                  </button>
                  <button
                    type="button"
                    disabled={tamperCheck.loading}
                    onClick={() =>
                      handleTamperToggle(
                        proof.route.feeBps < 10000
                          ? proof.route.feeBps + 1
                          : proof.route.feeBps - 1
                      )
                    }
                    className="text-[12px] px-3 py-1.5 border border-[var(--rule)] bg-[var(--sheet)] hover:border-[var(--ink)] cursor-pointer"
                  >
                    Tamper (+0.01%)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Check any existing order */}
        <section className="border-t border-[var(--rule)] pt-10 space-y-3">
          <h2 className="text-[16px] font-semibold">
            Check status of any order on Stellar Testnet
          </h2>
          <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2">
            <input
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Enter order number (e.g. 100001) or W... checkout address"
              className="flex-1 bg-[var(--sheet)] border border-[var(--rule)] focus:border-[var(--ink)] px-3.5 py-2 text-[14px] mono outline-none"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="px-5 py-2 bg-[var(--ink)] hover:bg-black text-white text-[14px] font-medium cursor-pointer shrink-0"
            >
              {lookupLoading ? "Checking..." : "Check order"}
            </button>
          </form>

          {lookupError && (
            <div className="text-[13px] text-[var(--refuse)]">{lookupError}</div>
          )}

          {lookupRoute && (
            <div className="bg-[var(--sheet)] border border-[var(--rule)] p-4 grid sm:grid-cols-4 gap-4 text-[13px]">
              <div>
                <div className="text-[var(--ink-3)] text-[12px]">Order</div>
                <div className="font-semibold mono mt-0.5">
                  #{lookupRoute.muxId} · {lookupRoute.status}
                </div>
              </div>
              <div>
                <div className="text-[var(--ink-3)] text-[12px]">Amount</div>
                <div className="font-semibold mono mt-0.5">
                  {lookupRoute.expectedAmountXlm} XLM
                </div>
              </div>
              <div>
                <div className="text-[var(--ink-3)] text-[12px]">USD Floor</div>
                <div className="font-semibold mono mt-0.5">
                  ${lookupRoute.minUsdFloor}
                </div>
              </div>
              <div>
                <div className="text-[var(--ink-3)] text-[12px]">Paid by</div>
                <div className="font-semibold mono mt-0.5">
                  {lookupRoute.payer
                    ? shortAddr(lookupRoute.payer, 6, 4)
                    : "Not paid yet"}
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-[var(--rule)] bg-[var(--sheet)] py-5 mt-8">
        <div className="max-w-[1040px] mx-auto px-5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[var(--ink-3)]">
          <span>ClearMux · Built on Stellar Protocol 30 Testnet</span>
          <div className="flex items-center gap-5">
            <Link href="/" className="hover:text-[var(--ink)] underline">
              Overview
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
