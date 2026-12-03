
import { formatCurrency } from "../config/constants";

export default function SummaryCards({ totalShared, totalCollected, totalPending }) {
  const cards = [
    {
      title: "Total Shared Expenses",
      amount: totalShared,
      color: "text-white",
      label: "All shared expenses",
    },
    {
      title: "Total Collected",
      amount: totalCollected,
      color: "text-emerald-400",
      label: "Payments received",
    },
    {
      title: "Total Pending",
      amount: totalPending,
      color: "text-amber-400",
      label: "Awaiting payments",
    },
  ];

  return (
    <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {cards.map((card) => (
        <div
          key={card.title}
          className="bg-[#141A18] border border-[#252D29] rounded-xl p-5 transition hover:border-[#34443C]"
        >
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {card.title}
          </p>

          <p className={`text-2xl font-semibold mt-3 ${card.color}`}>
            ₱{formatCurrency(card.amount)}
          </p>

          <p className="text-xs text-slate-500 mt-2">
            {card.label}
          </p>
        </div>
      ))}
    </section>
  );
}
