"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Loader2, ShieldX } from "lucide-react";
import { xlmToStroops } from "@/lib/format";
import type { ProofData } from "@/types/clearmux";

export function AuditorDisclosurePanel({ proof }: { proof: ProofData }) {
  const [advanceXlm, setAdvanceXlm] = useState(proof.invoiceDemo.advanceAXlm);
  const [feeBps, setFeeBps] = useState(String(proof.invoiceDemo.feeBpsA));
  const [saltHex, setSaltHex] = useState(proof.invoiceDemo.auditorSaltHex || "");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<{
    verified: boolean;
    recomputedCommitment: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAdvanceXlm(proof.invoiceDemo.advanceAXlm);
    setFeeBps(String(proof.invoiceDemo.feeBpsA));
    setSaltHex(proof.invoiceDemo.auditorSaltHex || "");
    setResult(null);
  }, [proof]);

  async function verifyAudit(overrideBps?: number) {
    setChecking(true);
    setError(null);
    try {
      const targetBps = overrideBps ?? Number(feeBps);
      if (overrideBps !== undefined) setFeeBps(String(overrideBps));

      const res = await fetch("/api/audit-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fingerprintHex: proof.invoiceDemo.poseidon2Fingerprint,
          advanceStroops: xlmToStroops(advanceXlm),
          feeBps: targetBps,
          saltHex,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audit check failed");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setChecking(false);
    }
  }

  return (
    <section className="rounded-2xl bg-[#0c111d] border border-slate-800 p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-cyan-400" />
            Selective Auditor Disclosure (Protocol 25 Poseidon2 Proof)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Competing lenders never see Lender A&apos;s terms, but Lender A can
            hand an auditor <span className="mono">(advance, fee_bps, salt)</span>{" "}
            to prove the exact deal against{" "}
            <span className="mono text-slate-200">verify_terms_commitment</span>{" "}
            on-chain.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            disabled={checking || !saltHex}
            onClick={() => verifyAudit(proof.invoiceDemo.feeBpsA)}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25 text-xs font-medium cursor-pointer"
          >
            Test Honest ({proof.invoiceDemo.feeBpsA} bps)
          </button>
          <button
            type="button"
            disabled={checking || !saltHex}
            onClick={() => verifyAudit(proof.invoiceDemo.feeBpsA + 1)}
            className="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 hover:bg-rose-500/25 text-xs font-medium cursor-pointer"
          >
            Tamper (+1 bps)
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Disclosed Advance (XLM)
          </label>
          <input
            value={advanceXlm}
            onChange={(e) => setAdvanceXlm(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Disclosed Fee (bps)
          </label>
          <input
            type="number"
            value={feeBps}
            onChange={(e) => setFeeBps(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            32-Byte Secret Auditor Salt
          </label>
          <input
            value={saltHex}
            onChange={(e) => setSaltHex(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs mono text-slate-100"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={checking || !saltHex}
          onClick={() => verifyAudit()}
          className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-xs transition flex items-center gap-2 cursor-pointer"
        >
          {checking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Verify Terms On-Chain
        </button>
        {error && <span className="text-xs text-rose-300">{error}</span>}
      </div>

      {result && (
        <div
          className={`rounded-xl p-3.5 border text-xs mono space-y-1 ${
            result.verified
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
              : "bg-rose-500/10 border-rose-500/30 text-rose-200"
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {result.verified ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ON-CHAIN POSEIDON2 AUDIT MATCH (true)
              </>
            ) : (
              <>
                <ShieldX className="w-4 h-4 text-rose-400" />
                TAMPERING DETECTED — ON-CHAIN COMMITMENT MISMATCH (false)
              </>
            )}
          </div>
          <div className="text-slate-300 break-all">
            Stored:{" "}
            <span className="text-white">{proof.invoiceDemo.termsCommitmentA}</span>
          </div>
          <div className="text-slate-300 break-all">
            Computed:{" "}
            <span className="text-white">{result.recomputedCommitment}</span>
          </div>
        </div>
      )}
    </section>
  );
}
