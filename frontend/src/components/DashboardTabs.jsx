
const TABS = [
  { id: "overview", label: "Overview" },
  { id: "bills", label: "Bills" },
  { id: "friends", label: "Friends" },
  { id: "payment-accounts", label: "Payment Accounts" },
  { id: "marketplace", label: "Marketplace" },
  { id: "business-orders", label: "Business Orders" },
  { id: "completed-payments", label: "Completed Payments" },
];

export default function DashboardTabs({
  view,
  onChange,
  friendRequestCount = 0,
}) {
  return (
    <nav className="flex gap-2 border-b border-slate-800 overflow-x-auto">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={`pb-3 px-3 text-sm border-b-2 transition cursor-pointer whitespace-nowrap ${
            view === tab.id
              ? "border-indigo-500 text-white"
              : "border-transparent text-slate-400 hover:text-white"
          }`}
        >
          {tab.label}
          {tab.id === "friends" && friendRequestCount > 0 && (
            <span className="ml-2 text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full">
              {friendRequestCount}
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}
