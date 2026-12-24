"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Globe, Loader2, Radio, RefreshCw } from "lucide-react";
import { shortAddr } from "@/lib/format";

interface FxQuote {
  symbol: string;
  feedCategory: string;
  oracleContractId: string;
  medianPriceUsd: string;
  spreadBps: number;
  oldestTimestamp: number;
  sourcesChecked: number;
}

interface ContractEventItem {
  ledger: number;
  txHash: string;
  explorerUrl: string;
  eventName: string;
  fingerprint: string | null;
}

export function FxOracleAndEventsPanel({ refreshKey }: { refreshKey?: string }) {
  const [symbol, setSymbol] = useState("EUR");
  const [fxQuote, setFxQuote] = useState<FxQuote | null>(null);
  const [fxLoading, setFxLoading] = useState(false);

  const [events, setEvents] = useState<ContractEventItem[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);

  async function loadFx(sym: string) {
    setSymbol(sym);
    setFxLoading(true);
    try {
      const r = await fetch(`/api/fx-guard?symbol=${encodeURIComponent(sym)}`);
      const d = await r.json();
      if (r.ok) setFxQuote(d);
    } finally {
      setFxLoading(false);
    }
  }

  async function loadEvents() {
    setEventsLoading(true);
    try {
      const r = await fetch("/api/events?limit=8");
      const d = await r.json();
      if (r.ok && Array.isArray(d.events)) setEvents(d.events);
    } finally {
      setEventsLoading(false);
    }
  }

  useEffect(() => {
    loadFx("EUR");
    loadEvents();
  }, [refreshKey]);

  return (
    <section className="grid md:grid-cols-2 gap-4">
      {/* Live Reflector SEP-40 FX Price Guard */}
      <div className="rounded-2xl bg-[#0c111d] border border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-400" />
              On-Chain Reflector SEP-40 FX Price Guard
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Invokes ClearMux <span className="mono">quote_fx_price_guard</span>{" "}
              against live Reflector Testnet feeds with staleness &amp; spread checks.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          {["EUR", "GBP", "XLM", "BTC"].map((sym) => (
            <button
              key={sym}
              type="button"
              onClick={() => loadFx(sym)}
              className={`px-3 py-1 rounded-lg text-xs mono border transition cursor-pointer ${
                symbol === sym
                  ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              {sym}/USD
            </button>
          ))}
        </div>

        {fxLoading ? (
          <div className="flex items-center gap-2 text-xs text-slate-400 py-4">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
            Querying Reflector SEP-40 Oracle via ClearMux...
          </div>
        ) : (
          fxQuote && (
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2 text-xs mono">
              <div className="flex justify-between">
                <span className="text-slate-400">Guarded Median Price</span>
                <span className="text-emerald-300 font-semibold text-sm">
                  ${fxQuote.medianPriceUsd}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Feed Source</span>
                <span className="text-slate-200">{fxQuote.feedCategory}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Oracle Contract</span>
                <span className="text-cyan-300">
                  {shortAddr(fxQuote.oracleContractId, 6, 6)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Staleness / Spread Check</span>
                <span className="text-emerald-400">
                  FRESH ({fxQuote.spreadBps} bps spread)
                </span>
              </div>
            </div>
          )
        )}
      </div>

      {/* Live Soroban RPC getEvents Stream */}
      <div className="rounded-2xl bg-[#0c111d] border border-slate-800 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Radio className="w-4 h-4 text-amber-400" />
              Live Soroban RPC Contract Event Stream
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Indexed directly from <span className="mono">getEvents</span> on{" "}
              <span className="mono">soroban-testnet.stellar.org</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={loadEvents}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
            title="Refresh events"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${eventsLoading ? "animate-spin" : ""}`}
            />
          </button>
        </div>

        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
          {events.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center mono">
              {eventsLoading ? "Scanning recent Testnet ledgers..." : "No recent events in ledger window."}
            </div>
          ) : (
            events.map((ev, idx) => (
              <div
                key={`${ev.txHash}-${idx}`}
                className="rounded-xl bg-slate-950 border border-slate-800/90 px-3 py-2 flex items-center justify-between gap-2 text-xs mono"
              >
                <div className="truncate">
                  <span className="text-amber-300">{ev.eventName}</span>{" "}
                  <span className="text-slate-500">· L#{ev.ledger}</span>
                  {ev.fingerprint && (
                    <div className="text-[11px] text-slate-400 truncate">
                      fp: {shortAddr(ev.fingerprint, 10, 8)}
                    </div>
                  )}
                </div>
                <a
                  href={ev.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-cyan-300 hover:underline inline-flex items-center gap-1"
                >
                  {shortAddr(ev.txHash, 6, 4)}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
