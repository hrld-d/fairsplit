import { formatCurrency } from "../config/constants";

export default function SummaryCards({ totalShared, totalCollected, totalPending }) {
  return (
    <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
        <p className="text-xs uppercase tracking-wider text-slate-400">
          Total Shared Expenses
        </p>
        <p className="text-2xl font-bold text-white mt-2">
          ₱{formatCurrency(totalShared)}
        </p>
      </div>
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
        <p className="text-xs uppercase tracking-wider text-slate-400">
          Total Collected
        </p>
        <p className="text-2xl font-bold text-emerald-400 mt-2">
          ₱{formatCurrency(totalCollected)}
        </p>
      </div>
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-5">
        <p className="text-xs uppercase tracking-wider text-slate-400">
          Total Pending
        </p>
        <p className="text-2xl font-bold text-amber-400 mt-2">
          ₱{formatCurrency(totalPending)}
        </p>
      </div>
    </section>
  );
}