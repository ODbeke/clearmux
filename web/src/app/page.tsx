"use client";

import { useEffect, useMemo, useState } from "react";
import initialProof from "@/data/testnet-proof.json";
import { shortAddr, xlmToStroops } from "@/lib/format";
import { decodeClientMuxedContract } from "@/lib/muxClient";
import {
  disconnectStellarWallet,
  openStellarWalletsModal,
  signOpenRouteWithWallet,
} from "@/lib/walletsKit";
import type {
  ProofData,
  SerializedRouteRecord,
  WalletState,
} from "@/types/clearmux";

const PRESETS = [
  { label: "Studio retainer (85/15)", ref: "ORD-2026-0419", amount: "100", feePct: "15" },
  { label: "API usage batch (92/8)", ref: "ORD-2026-0872", amount: "250", feePct: "8" },
  { label: "Type license (88/12)", ref: "ORD-2026-1104", amount: "60", feePct: "12" },
];

export default function ClearMuxDesk() {
  const [proof, setProof] = useState<ProofData>(initialProof as ProofData);
  const [ledgerInfo, setLedgerInfo] = useState<{
    latestLedger: number | null;
    xlmUsd: string | null;
  }>({
    latestLedger: initialProof.checks.payMuxedOnce.ledger,
    xlmUsd: initialProof.route.liveXlmUsd.slice(0, 6),
  });

  // Form controls
  const [orderLabel, setOrderLabel] = useState("ORD-2026-0419");
  const [amountXlm, setAmountXlm] = useState("100");
  const [feePct, setFeePct] = useState("15");
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Wallet state (optional Stellar Wallets Kit)
  const [wallet, setWallet] = useState<WalletState>({
    connected: false,
    publicKey: null,
  });
  const [walletMsg, setWalletMsg] = useState<string | null>(null);
  const [walletSigning, setWalletSigning] = useState(false);

  // Inline Poseidon2 receipt tamper check (Row 04)
  const [auditState, setAuditState] = useState<{
    loading: boolean;
    testedBps: number;
    verified: boolean;
  }>({
    loading: false,
    testedBps: initialProof.route.feeBps + 1,
    verified: false,
  });

  // Chain reader (Section 03)
  const [lookupInput, setLookupInput] = useState(
    initialProof.route.muxedAddress
  );
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupRoute, setLookupRoute] = useState<SerializedRouteRecord | null>(
    null
  );
  const [lookupError, setLookupError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (d.latestLedger) {
          setLedgerInfo({
            latestLedger: Number(d.latestLedger),
            xlmUsd: d.xlmUsd || null,
          });
        }
      })
      .catch(() => {});
  }, []);

  const muxBytes = useMemo(() => {
    try {
      return decodeClientMuxedContract(proof.route.muxedAddress);
    } catch {
      return null;
    }
  }, [proof.route.muxedAddress]);

  const numericAmount = Math.max(Number(amountXlm) || 0, 0);
  const numericFeePct = Math.min(Math.max(Number(feePct) || 0, 0), 50);
  const previewDesk = ((numericAmount * numericFeePct) / 100).toFixed(2);
  const previewPrimary = (numericAmount - Number(previewDesk)).toFixed(2);

  async function handleRunCycle(e: React.FormEvent) {
    e.preventDefault();
    setRunning(true);
    setRunError(null);
    try {
      const feeBps = Math.round(numericFeePct * 100);
      const res = await fetch("/api/run-live-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderLabel,
          amountXlm: numericAmount || 100,
          feeBps,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Testnet execution failed");
      setProof(data);
      setLookupInput(data.route.muxedAddress);
      setLookupRoute(null);
      setAuditState({
        loading: false,
        testedBps: data.route.feeBps + 1,
        verified: false,
      });
      setOrderLabel(`ORD-2026-${Math.floor(1000 + Math.random() * 9000)}`);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  async function handleVerifySplit(targetBps: number) {
    setAuditState((prev) => ({ ...prev, loading: true }));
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
      if (!res.ok) throw new Error(data.error || "Verification failed");
      setAuditState({
        loading: false,
        testedBps: targetBps,
        verified: Boolean(data.verified),
      });
    } catch {
      setAuditState((prev) => ({ ...prev, loading: false }));
    }
  }

  async function handleWalletToggle() {
    setWalletMsg(null);
    if (wallet.connected) {
      await disconnectStellarWallet();
      setWallet({ connected: false, publicKey: null });
      return;
    }
    try {
      const next = await openStellarWalletsModal();
      setWallet(next);
    } catch (err) {
      setWalletMsg(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleSignWithWallet() {
    if (!wallet.publicKey) return;
    setWalletSigning(true);
    setWalletMsg(null);
    try {
      const feeBps = Math.round(numericFeePct * 100);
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
        amountStroops: xlmToStroops(numericAmount || 100),
        splitCommitmentHex: commData.splitCommitment,
        expiresAtUnix: Math.floor(Date.now() / 1000) + 7 * 86400,
      });

      setLookupInput(signed.muxedAddress);
      setWalletMsg(`Minted route #${signed.muxId} (${shortAddr(signed.muxedAddress, 10, 8)}) · Tx ${shortAddr(signed.hash, 8, 6)}`);
    } catch (err) {
      setWalletMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setWalletSigning(false);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setLookupLoading(true);
    setLookupError(null);
    try {
      const res = await fetch(
        `/api/inspect?query=${encodeURIComponent(lookupInput.trim())}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Chain read failed");
      setLookupRoute(data.route);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : String(err));
      setLookupRoute(null);
    } finally {
      setLookupLoading(false);
    }
  }

  function copyMuxedAddress() {
    navigator.clipboard?.writeText(proof.route.muxedAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Utility Bar */}
      <header className="bg-[var(--sheet)] border-b border-[var(--rule)] sticky top-0 z-20">
        <div className="max-w-[1120px] mx-auto px-5 h-[52px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-[22px] h-[22px] bg-[var(--ink)] text-white mono text-[11px] font-semibold inline-flex items-center justify-center select-none">
              W
            </span>
            <span className="font-semibold tracking-tight text-[15px]">
              CLEARMUX
            </span>
            <span className="hidden sm:inline text-[var(--rule)]">|</span>
            <span className="hidden sm:inline mono text-[11px] text-[var(--ink-3)]">
              PROTOCOL 30 TESTNET
              {ledgerInfo.latestLedger ? ` · L#${ledgerInfo.latestLedger}` : ""}
              {ledgerInfo.xlmUsd ? ` · XLM $${ledgerInfo.xlmUsd}` : ""}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <a
              href={`https://lab.stellar.org/r/testnet/contract/${proof.contractId}`}
              target="_blank"
              rel="noreferrer"
              className="mono text-[12px] text-[var(--ink-2)] hover:text-[var(--ink)] underline underline-offset-4"
            >
              {shortAddr(proof.contractId, 5, 5)} ↗
            </a>
            <button
              type="button"
              onClick={handleWalletToggle}
              className="mono text-[12px] px-3 py-1 border border-[var(--ink)] bg-[var(--sheet)] hover:bg-[var(--sheet-2)] cursor-pointer transition-colors"
            >
              {wallet.connected && wallet.publicKey
                ? `${shortAddr(wallet.publicKey, 5, 4)} · Disconnect`
                : "Connect wallet"}
            </button>
          </div>
        </div>
        {walletMsg && (
          <div className="border-t border-[var(--rule)] bg-[var(--sheet-2)] px-5 py-1.5 text-center mono text-[12px] text-[var(--ink-2)]">
            {walletMsg}
          </div>
        )}
      </header>

      <main className="max-w-[1120px] mx-auto px-5 flex-1 w-full">
        {/* Hero Thesis */}
        <section className="pt-14 pb-10 border-b border-[var(--rule)]">
          <div className="eyebrow mb-3">
            CAP-0084 MUXED CONTRACTS · CAP-0075 BN254 POSEIDON2 · REFLECTOR SEP-40
          </div>
          <h1 className="text-[clamp(32px,4.8vw,56px)] font-semibold tracking-[-0.035em] leading-[1.04] max-w-[820px]">
            One Soroban contract. 2<sup>64</sup> self-routing{" "}
            <span className="mono font-medium text-[var(--cobalt)]">W...</span>{" "}
            checkout addresses.
          </h1>
          <p className="mt-4 text-[16px] text-[var(--ink-2)] max-w-[680px] leading-[1.55]">
            Mint a dedicated Protocol 30 <span className="mono">W...</span>{" "}
            address per order with no memo to forget and no per-user contract to
            deploy. Your downstream revenue split stays sealed behind a BN254
            Poseidon2 commitment, Reflector enforces your USD floor at
            settlement, and paying the same <span className="mono">W...</span>{" "}
            address twice refuses on-chain.
          </p>
        </section>

        {/* 01: Interactive Clearing Desk + Stamped Clearing Voucher */}
        <section className="py-12 border-b border-[var(--rule)] grid lg:grid-cols-12 gap-8 items-start">
          {/* Left: Controls (5 cols) */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <div className="eyebrow">01 · Configure &amp; Fire</div>
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] mt-1">
                Mint and settle a live W... route
              </h2>
            </div>

            {/* Preset strip */}
            <div className="grid grid-cols-3 border border-[var(--rule)] bg-[var(--sheet)] divide-x divide-[var(--rule)]">
              {PRESETS.map((p) => (
                <button
                  key={p.ref}
                  type="button"
                  onClick={() => {
                    setOrderLabel(p.ref);
                    setAmountXlm(p.amount);
                    setFeePct(p.feePct);
                  }}
                  className={`px-2.5 py-2 text-left text-[12px] transition-colors cursor-pointer ${
                    orderLabel === p.ref
                      ? "bg-[var(--ink)] text-white font-medium"
                      : "text-[var(--ink-2)] hover:bg-[var(--sheet-2)]"
                  }`}
                >
                  {p.label.split(" (")[0]}
                </button>
              ))}
            </div>

            <form onSubmit={handleRunCycle} className="space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[var(--ink-2)] mb-1">
                  Order reference (off-chain label)
                </label>
                <input
                  value={orderLabel}
                  onChange={(e) => setOrderLabel(e.target.value)}
                  className="w-full bg-[var(--sheet)] border border-[var(--rule)] focus:border-[var(--ink)] px-3 py-2 mono text-[13px] outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[var(--ink-2)] mb-1">
                    Checkout amount (XLM)
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={500}
                    value={amountXlm}
                    onChange={(e) => setAmountXlm(e.target.value)}
                    className="w-full bg-[var(--sheet)] border border-[var(--rule)] focus:border-[var(--ink)] px-3 py-2 mono text-[13px] outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--ink-2)] mb-1">
                    Desk fee split (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={feePct}
                    onChange={(e) => setFeePct(e.target.value)}
                    className="w-full bg-[var(--sheet)] border border-[var(--rule)] focus:border-[var(--ink)] px-3 py-2 mono text-[13px] outline-none"
                    required
                  />
                </div>
              </div>

              <div className="bg-[var(--sheet-2)] border border-[var(--rule)] px-3.5 py-2.5 mono text-[12px] flex justify-between text-[var(--ink-2)]">
                <span>Sealed split preview</span>
                <span className="text-[var(--ink)] font-medium">
                  {previewPrimary} / {previewDesk} XLM
                </span>
              </div>

              {runError && (
                <div className="bg-[var(--refuse-bg)] border border-[var(--refuse)] text-[var(--refuse)] px-3 py-2 text-[12px] mono">
                  {runError}
                </div>
              )}

              <button
                type="submit"
                disabled={running}
                className="w-full bg-[var(--cobalt)] hover:bg-[var(--cobalt-hover)] disabled:opacity-55 text-white font-medium text-[14px] py-2.5 px-4 transition-colors cursor-pointer"
              >
                {running
                  ? "Running 4 checks on Stellar Testnet (~22s)..."
                  : "Run live clearing cycle on Testnet"}
              </button>

              {wallet.connected && (
                <button
                  type="button"
                  disabled={walletSigning}
                  onClick={handleSignWithWallet}
                  className="w-full border border-[var(--ink)] bg-[var(--sheet)] hover:bg-[var(--sheet-2)] text-[var(--ink)] text-[13px] font-medium py-2 px-4 cursor-pointer"
                >
                  {walletSigning
                    ? "Waiting for wallet signature..."
                    : "Sign open_route with connected wallet →"}
                </button>
              )}
            </form>
          </div>

          {/* Right: Signature Artifact — Stamped Clearing Voucher (7 cols) */}
          <div className="lg:col-span-7 bg-[var(--sheet)] border border-[var(--rule)] border-t-2 border-t-[var(--rule-strong)]">
            <div className="px-5 py-3.5 border-b border-[var(--rule)] bg-[var(--sheet-2)] flex flex-wrap items-center justify-between gap-2">
              <div className="mono text-[12px] font-medium">
                CLEARING VOUCHER · ROUTE #{proof.route.muxId} ({proof.route.orderLabel})
              </div>
              <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--ok-bg)] text-[var(--ok)]">
                SETTLED · {proof.route.contractCustodyXlm} XLM CUSTODY
              </span>
            </div>

            <div className="p-5 space-y-5">
              {/* Protocol 30 W... Address + 40-Byte Anatomy */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="eyebrow">
                    Protocol 30 Muxed Contract Address (CAP-0084)
                  </span>
                  <button
                    type="button"
                    onClick={copyMuxedAddress}
                    className="mono text-[11px] text-[var(--cobalt)] hover:underline cursor-pointer"
                  >
                    {copied ? "Copied" : "Copy W... address"}
                  </button>
                </div>
                <div className="bg-[var(--sheet-2)] border border-[var(--rule)] p-3 mono text-[13px] font-medium break-all select-all">
                  {proof.route.muxedAddress}
                </div>
                {muxBytes && (
                  <div className="grid sm:grid-cols-12 border-x border-b border-[var(--rule)] mono text-[11px]">
                    <div className="sm:col-span-8 px-3 py-1.5 border-b sm:border-b-0 sm:border-r border-[var(--rule)] truncate text-[var(--ink-2)]">
                      <span className="text-[var(--ink-3)]">32B CONTRACT </span>
                      {shortAddr(muxBytes.contractHashHex, 14, 12)}
                    </div>
                    <div className="sm:col-span-4 px-3 py-1.5 bg-[var(--sheet-2)] text-[var(--ink)]">
                      <span className="text-[var(--ink-3)]">8B ID </span>
                      0x{muxBytes.muxIdHex}
                    </div>
                  </div>
                )}
              </div>

              {/* Public vs Off-Chain Split Table */}
              <div className="grid sm:grid-cols-2 border border-[var(--rule)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--rule)]">
                <div className="p-3.5 space-y-2">
                  <div className="eyebrow">Visible on Stellar Ledger</div>
                  <div className="flex justify-between text-[13px]">
                    <span className="text-[var(--ink-2)]">Expected payment</span>
                    <span className="mono font-medium">
                      {proof.route.amountXlm} XLM
                    </span>
                  </div>
                  <div className="flex justify-between text-[13px]">
                    <span className="text-[var(--ink-2)]">Reflector USD floor</span>
                    <span className="mono font-medium">
                      ${proof.route.minUsdFloor}
                    </span>
                  </div>
                  <div className="pt-1 border-t border-[var(--rule)]">
                    <div className="text-[11px] text-[var(--ink-3)]">
                      Poseidon2 split commitment
                    </div>
                    <div className="mono text-[11px] text-[var(--ink)] truncate mt-0.5">
                      {proof.route.splitCommitment}
                    </div>
                  </div>
                </div>

                <div className="p-3.5 space-y-2 bg-[var(--sheet-2)]">
                  <div className="eyebrow">Sealed Until Settlement</div>
                  <div className="flex justify-between text-[13px]">
                    <span className="text-[var(--ink-2)]">Primary payout</span>
                    <span className="mono font-medium">
                      {proof.route.primaryShareXlm} XLM (
                      {((10000 - proof.route.feeBps) / 100).toFixed(1)}%)
                    </span>
                  </div>
                  <div className="flex justify-between text-[13px]">
                    <span className="text-[var(--ink-2)]">Desk fee payout</span>
                    <span className="mono font-medium">
                      {proof.route.feeShareXlm} XLM (
                      {(proof.route.feeBps / 100).toFixed(1)}%)
                    </span>
                  </div>
                  <div className="pt-1 border-t border-[var(--rule)]">
                    <div className="text-[11px] text-[var(--ink-3)]">
                      Recipient accounts (not in route storage)
                    </div>
                    <div className="mono text-[11px] text-[var(--ink-2)] mt-0.5">
                      {shortAddr(proof.actors.primaryRecipient, 6, 4)} ·{" "}
                      {shortAddr(proof.actors.feeRecipient, 6, 4)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 02: What the Chain Says — 4-Row Verification Ledger */}
        <section className="py-12 border-b border-[var(--rule)] space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="eyebrow">02 · What the Chain Says</div>
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] mt-1">
                Four deterministic checks on Stellar Testnet
              </h2>
            </div>
            <span className="mono text-[12px] text-[var(--ink-3)]">
              Live Reflector XLM/USD ${proof.route.liveXlmUsd} &ge; floor $
              {proof.route.minUsdFloor}
            </span>
          </div>

          <div className="bg-[var(--sheet)] border border-[var(--rule)] border-t-2 border-t-[var(--rule-strong)] divide-y divide-[var(--rule)]">
            {/* Row 1 */}
            <div className="px-5 py-3.5 grid sm:grid-cols-12 gap-2 items-center text-[13px]">
              <div className="sm:col-span-3 mono font-medium">
                01 · open_route
              </div>
              <div className="sm:col-span-2">
                <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--ok-bg)] text-[var(--ok)]">
                  ALLOW
                </span>
              </div>
              <div className="sm:col-span-5 text-[var(--ink-2)]">
                Mints route <span className="mono">#{proof.route.muxId}</span>{" "}
                and anchors BN254 Poseidon2 split digest.
              </div>
              <div className="sm:col-span-2 sm:text-right">
                <a
                  href={proof.checks.openRoute.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mono text-[12px] text-[var(--cobalt)] hover:underline"
                >
                  {shortAddr(proof.checks.openRoute.hash, 6, 6)} ↗
                </a>
              </div>
            </div>

            {/* Row 2 */}
            <div className="px-5 py-3.5 grid sm:grid-cols-12 gap-2 items-center text-[13px]">
              <div className="sm:col-span-3 mono font-medium">
                02 · pay_muxed_route
              </div>
              <div className="sm:col-span-2">
                <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--ok-bg)] text-[var(--ok)]">
                  SETTLED
                </span>
              </div>
              <div className="sm:col-span-5 text-[var(--ink-2)]">
                Splits{" "}
                <span className="mono text-[var(--ink)]">
                  {proof.route.primaryShareXlm} + {proof.route.feeShareXlm} XLM
                </span>{" "}
                via <span className="mono">W...</span>; contract retains{" "}
                <span className="mono">0.00</span>.
              </div>
              <div className="sm:col-span-2 sm:text-right">
                <a
                  href={proof.checks.payMuxedOnce.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mono text-[12px] text-[var(--cobalt)] hover:underline"
                >
                  {shortAddr(proof.checks.payMuxedOnce.hash, 6, 6)} ↗
                </a>
              </div>
            </div>

            {/* Row 3 */}
            <div className="px-5 py-3.5 grid sm:grid-cols-12 gap-2 items-center text-[13px]">
              <div className="sm:col-span-3 mono font-medium">
                03 · replay same W...
              </div>
              <div className="sm:col-span-2">
                <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--refuse-bg)] text-[var(--refuse)]">
                  REFUSE
                </span>
              </div>
              <div className="sm:col-span-5 mono text-[12px] text-[var(--ink-2)]">
                {proof.checks.replaySameMuxedAddress.code}
              </div>
              <div className="sm:col-span-2 sm:text-right mono text-[12px] text-[var(--ink-3)]">
                0 stroops moved
              </div>
            </div>

            {/* Row 4 — Interactive Poseidon2 Tamper Flip */}
            <div className="px-5 py-3.5 grid sm:grid-cols-12 gap-2 items-center text-[13px] bg-[var(--sheet-2)]">
              <div className="sm:col-span-3 mono font-medium">
                04 · split proof ({auditState.testedBps} bps)
              </div>
              <div className="sm:col-span-2">
                {auditState.verified ? (
                  <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--ok-bg)] text-[var(--ok)]">
                    MATCH
                  </span>
                ) : (
                  <span className="mono text-[11px] font-semibold px-2 py-0.5 bg-[var(--refuse-bg)] text-[var(--refuse)]">
                    REFUSE
                  </span>
                )}
              </div>
              <div className="sm:col-span-4 text-[var(--ink-2)]">
                {auditState.verified
                  ? "Exact Poseidon2 pre-image verified on Testnet."
                  : "Error(Contract, #11) · SplitProofInvalid (+1 bps tamper)."}
              </div>
              <div className="sm:col-span-3 sm:text-right flex sm:justify-end gap-1.5">
                <button
                  type="button"
                  disabled={auditState.loading}
                  onClick={() => handleVerifySplit(proof.route.feeBps)}
                  className={`mono text-[11px] px-2 py-1 border cursor-pointer ${
                    auditState.testedBps === proof.route.feeBps
                      ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                      : "bg-[var(--sheet)] border-[var(--rule)] text-[var(--ink-2)]"
                  }`}
                >
                  Honest ({proof.route.feeBps})
                </button>
                <button
                  type="button"
                  disabled={auditState.loading}
                  onClick={() => handleVerifySplit(proof.route.feeBps + 1)}
                  className={`mono text-[11px] px-2 py-1 border cursor-pointer ${
                    auditState.testedBps === proof.route.feeBps + 1
                      ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                      : "bg-[var(--sheet)] border-[var(--rule)] text-[var(--ink-2)]"
                  }`}
                >
                  Tamper (+1)
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 03: Read Any W... Address on Testnet */}
        <section className="py-12 space-y-4">
          <div>
            <div className="eyebrow">03 · Read Chain State</div>
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] mt-1">
              Inspect any W... address or route ID
            </h2>
          </div>

          <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2">
            <input
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Paste Protocol 30 W... address or numeric route ID (100001)"
              className="flex-1 bg-[var(--sheet)] border border-[var(--rule)] focus:border-[var(--ink)] px-3.5 py-2.5 mono text-[12px] outline-none"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              className="px-5 py-2.5 bg-[var(--ink)] hover:bg-black text-white font-medium text-[13px] cursor-pointer shrink-0"
            >
              {lookupLoading ? "Reading RPC..." : "Read chain"}
            </button>
          </form>

          {lookupError && (
            <div className="bg-[var(--refuse-bg)] border border-[var(--refuse)] text-[var(--refuse)] px-3.5 py-2.5 mono text-[12px]">
              {lookupError}
            </div>
          )}

          {lookupRoute && (
            <div className="bg-[var(--sheet)] border border-[var(--rule)] p-4 grid sm:grid-cols-4 gap-4 mono text-[12px]">
              <div>
                <div className="text-[var(--ink-3)] text-[11px]">ROUTE / STATUS</div>
                <div className="font-semibold mt-0.5">
                  #{lookupRoute.muxId} · {lookupRoute.status.toUpperCase()}
                </div>
              </div>
              <div>
                <div className="text-[var(--ink-3)] text-[11px]">EXPECTED AMOUNT</div>
                <div className="font-semibold mt-0.5">
                  {lookupRoute.expectedAmountXlm} XLM
                </div>
              </div>
              <div>
                <div className="text-[var(--ink-3)] text-[11px]">USD FLOOR</div>
                <div className="font-semibold mt-0.5">
                  ${lookupRoute.minUsdFloor}
                </div>
              </div>
              <div>
                <div className="text-[var(--ink-3)] text-[11px]">PAYER</div>
                <div className="font-semibold mt-0.5">
                  {lookupRoute.payer ? shortAddr(lookupRoute.payer, 6, 5) : "Unpaid"}
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-[var(--rule)] bg-[var(--sheet)] py-5">
        <div className="max-w-[1120px] mx-auto px-5 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--ink-3)] mono">
          <span>
            CLEARMUX · STELLAR PROTOCOL 30 · {proof.stats.totalOpened} OPENED ·{" "}
            {proof.stats.totalPaid} SETTLED ({proof.stats.totalVolumeXlm} XLM)
          </span>
          <div className="flex items-center gap-4">
            <a href="/llms.txt" target="_blank" rel="noreferrer" className="hover:text-[var(--ink)] underline">
              /llms.txt
            </a>
            <a
              href={`https://lab.stellar.org/r/testnet/contract/${proof.contractId}`}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--ink)] underline"
            >
              Stellar Lab ↗
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
