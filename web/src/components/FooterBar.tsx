export function FooterBar({ contractId }: { contractId: string }) {
  return (
    <footer className="border-t border-slate-800/70 mt-14 py-6 text-xs text-slate-500">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
        <div>
          ClearMux · Built for{" "}
          <span className="text-slate-300">Stellar Hacks: Full Orbit</span>{" "}
          (Protocol 25 Poseidon2 + Protocol 30 CAP-0084 Muxed Contracts)
        </div>
        <div className="mono text-slate-400">{contractId}</div>
      </div>
    </footer>
  );
}
