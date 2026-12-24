"use client";

import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import type { InspectResponse, RegistryStats } from "@/types/clearmux";

interface RpcInspectorPanelProps {
  defaultQuery: string;
  onStatsRefresh?: (stats: RegistryStats) => void;
}

export function RpcInspectorPanel({
  defaultQuery,
  onStatsRefresh,
}: RpcInspectorPanelProps) {
  const [query, setQuery] = useState(defaultQuery);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<InspectResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setQuery(defaultQuery);
  }, [defaultQuery]);

  async function handleInspect(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/inspect?query=${encodeURIComponent(query.trim())}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "RPC lookup failed");
      setResult(data);
      if (data.stats && onStatsRefresh) onStatsRefresh(data.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl bg-[#0c111d] border border-slate-800 p-6 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <Search className="w-4 h-4 text-emerald-400" />
          Live Soroban Testnet RPC Inspector
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Query <span className="mono">soroban-testnet.stellar.org</span>{" "}
          directly using any <span className="mono">W...</span> muxed contract
          address, numeric <span className="mono">mux_id</span>, or 64-hex
          Poseidon2 fingerprint.
        </p>
      </div>

      <form onSubmit={handleInspect} className="flex flex-col sm:flex-row gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Paste W... muxed contract address, mux_id (100001), or 0x... fingerprint"
          className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs mono text-slate-100 focus:outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-white text-slate-950 font-semibold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Search className="w-4 h-4" />
          )}
          Query Live RPC
        </button>
      </form>

      {error && (
        <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3">
          {error}
        </div>
      )}

      {result && (
        <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3 text-xs mono">
          {result.decodedMux && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200">
              Decoded W... -&gt; Base Contract:{" "}
              <span className="text-white">{result.decodedMux.contractId}</span>{" "}
              | mux_id:{" "}
              <span className="text-white">{result.decodedMux.muxId}</span>
            </div>
          )}
          {result.record ? (
            <pre className="text-emerald-300 overflow-x-auto leading-relaxed">
              {JSON.stringify(result.record, null, 2)}
            </pre>
          ) : (
            <div className="text-slate-400">
              No invoice record found on-chain for that query.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
