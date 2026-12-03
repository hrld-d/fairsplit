
import { formatCurrency } from "../config/constants";

export default function BalancesSection({ memberBalances }) {
  return (
    <section className="rounded-xl bg-[#141A18] border border-[#252D29] p-6">
      <h2 className="text-lg font-semibold text-white mb-5">
        Per-Member Balances
      </h2>

      {memberBalances.length === 0 ? (
        <p className="text-sm text-slate-400">
          No member balances to display yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {memberBalances.map((m) => (
            <div
              key={m.memberName}
              className="rounded-lg bg-[#0B0F0E] border border-[#252D29] p-4 space-y-3 transition hover:border-[#34443C]"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-slate-100 truncate">
                  {m.memberName}
                </span>

                <span
                  className={`text-xs font-medium px-2.5 py-1 rounded-md ${
                    m.remaining <= 0.01
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-amber-500/10 text-amber-400"
                  }`}
                >
                  {m.remaining <= 0.01
                    ? "Settled"
                    : `Owes ₱${formatCurrency(m.remaining)}`}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#252D29]">
                <div>
                  <p className="text-xs text-slate-500 mb-1">Total Share</p>
                  <p className="text-sm font-medium text-slate-200">
                    ₱{formatCurrency(m.totalShare)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500 mb-1">Paid</p>
                  <p className="text-sm font-medium text-emerald-400">
                    ₱{formatCurrency(m.paid)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
