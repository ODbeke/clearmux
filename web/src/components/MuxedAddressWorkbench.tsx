"use client";

import { useMemo, useState } from "react";
import { Binary } from "lucide-react";
import { encodeClientMuxedContract } from "@/lib/muxClient";

interface MuxedAddressWorkbenchProps {
  defaultContractId: string;
  defaultMuxId: number;
}

export function MuxedAddressWorkbench({
  defaultContractId,
  defaultMuxId,
}: MuxedAddressWorkbenchProps) {
  const [contractId, setContractId] = useState(defaultContractId);
  const [muxId, setMuxId] = useState(String(defaultMuxId));

  const breakdown = useMemo(() => {
    try {
      return {
        data: encodeClientMuxedContract(contractId, muxId),
        err: null,
      };
    } catch (e) {
      return {
        data: null,
        err: e instanceof Error ? e.message : String(e),
      };
    }
  }, [contractId, muxId]);

  return (
    <section className="rounded-2xl bg-[#0c111d] border border-slate-800 p-6 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Binary className="w-4 h-4 text-amber-400" />
          Protocol 30 CAP-0084{" "}
          <span className="mono text-amber-300">W...</span> Byte-Layout Encoder
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Interactive 40-byte payload builder:{" "}
          <span className="mono text-slate-300">
            [32-byte C... contract hash || 8-byte big-endian u64 mux_id]
          </span>{" "}
          -&gt; StrKey <span className="mono text-amber-300">W...</span>.
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs text-slate-400 mb-1">
            Base Contract Address (C...)
          </label>
          <input
            value={contractId}
            onChange={(e) => setContractId(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs mono text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">
            64-Bit Virtual Invoice ID (mux_id)
          </label>
          <input
            type="number"
            min={1}
            value={muxId}
            onChange={(e) => setMuxId(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-xs mono text-slate-100"
          />
        </div>
      </div>

      {breakdown.err ? (
        <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3">
          {breakdown.err}
        </div>
      ) : (
        breakdown.data && (
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2 text-xs mono">
            <div>
              <span className="text-slate-400">Protocol 30 W... StrKey: </span>
              <span className="text-amber-300 break-all">
                {breakdown.data.muxedAddress}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Bytes [0..32] Contract : </span>
              <span className="text-emerald-300 break-all">
                {breakdown.data.contractHashHex}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Bytes [32..40] u64 BE  : </span>
              <span className="text-cyan-300">{breakdown.data.muxIdHex}</span>
            </div>
          </div>
        )
      )}
    </section>
  );
}
