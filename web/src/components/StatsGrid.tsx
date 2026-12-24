import type { RegistryStats } from "@/types/clearmux";

export function StatsGrid({ stats }: { stats: RegistryStats }) {
  const items = [
    { label: "Registered", val: stats.totalRegistered },
    { label: "Buyer Attested", val: stats.totalAttested },
    { label: "Financed", val: stats.totalFinanced },
    { label: "Settled via W...", val: stats.totalSettled },
    { label: "Cancelled", val: stats.totalCancelled ?? 0 },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
      {items.map((s) => (
        <div
          key={s.label}
          className="rounded-xl bg-slate-900/70 border border-slate-800 px-3.5 py-3"
        >
          <div className="text-xl font-semibold text-white mono">{s.val}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{s.label}</div>
        </div>
      ))}
    </div>
  );
}
