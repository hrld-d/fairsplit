import { formatCurrency } from "../config/constants";

export default function BalancesSection({ memberBalances }) {
  return (
    <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6">
      <h2 className="text-lg font-semibold text-white mb-4">Per-Member Balances</h2>
      {memberBalances.length === 0 ? (
        <p className="text-sm text-slate-400">No member balances to display yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {memberBalances.map((m) => (
            <div
              key={m.memberName}
              className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">{m.memberName}</span>
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    m.remaining <= 0.01
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-amber-500/15 text-amber-400"
                  }`}
                >
                  {m.remaining <= 0.01
                    ? "Settled"
                    : `Owes ₱${formatCurrency(m.remaining)}`}
                </span>
              </div>
              <div className="text-xs text-slate-400 flex justify-between pt-1">
                <span>Total Share: ₱{formatCurrency(m.totalShare)}</span>
                <span>Paid: ₱{formatCurrency(m.paid)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}