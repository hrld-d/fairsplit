import { CATEGORIES, formatCurrency } from "../config/constants";

export default function ExpensesList({
  expenses,
  loading,
  error,
  search,
  setSearch,
  categoryFilter,
  setCategoryFilter,
  statusFilter,
  setStatusFilter,
  currentUserId,
  onExportCsv,
  onPayShare,
  onEditExpense,
  onDeleteExpense,
}) {
  const hasActiveFilters =
    Boolean(String(search || "").trim()) ||
    categoryFilter !== "All" ||
    statusFilter !== "All";

  function handleResetFilters() {
    setSearch("");
    setCategoryFilter("All");
    setStatusFilter("All");
  }

  return (
    <section className="rounded-xl bg-[#141A18] border border-[#252D29] p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-white">Shared Bills</h2>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            placeholder="Search title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-lg bg-[#0B0F0E] border border-[#252D29] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-600"
          />

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg bg-[#0B0F0E] border border-[#252D29] px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-emerald-600"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg bg-[#0B0F0E] border border-[#252D29] px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-emerald-600"
          >
            <option value="All">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Settled">Settled</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="rounded-lg bg-[#1C2521] hover:bg-[#26332D] border border-[#252D29] px-3 py-2 text-xs font-medium text-slate-300 transition cursor-pointer"
            >
              Reset
            </button>
          )}

          <button
            type="button"
            onClick={onExportCsv}
            disabled={expenses.length === 0}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 px-3 py-2 text-xs font-medium text-white transition cursor-pointer"
          >
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-500/10 border border-rose-500/20 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400 py-4">
          Loading expenses...
        </p>
      ) : expenses.length === 0 ? (
        <p className="text-sm text-slate-400 py-4">
          No shared expenses match your current filters.
        </p>
      ) : (
        <div className="space-y-4">
          {expenses.map((expense) => {
            const isOwner = expense.isOwner !== false;
            const listing = expense.listing;

            return (
              <div
                key={expense.id}
                className="rounded-xl bg-[#0B0F0E] border border-[#252D29] p-4 space-y-4 transition hover:border-[#34443C]"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="font-semibold text-white text-base">
                        {expense.title}
                      </h3>

                      <span className="text-xs px-2.5 py-1 rounded-md bg-[#1C2521] text-slate-300">
                        {expense.category}
                      </span>

                      <span
                        className={`text-xs px-2.5 py-1 rounded-md font-medium ${
                          expense.status === "Settled"
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-amber-500/10 text-amber-400"
                        }`}
                      >
                        {expense.status}
                      </span>

                      {!isOwner && (
                        <span className="text-xs px-2.5 py-1 rounded-md bg-[#1C2521] text-slate-400">
                          Shared by @{expense.ownerUsername}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-500 mt-2">
                      Date: {expense.date} • Total:{" "}
                      <span className="text-slate-200 font-medium">
                        ₱{formatCurrency(expense.totalAmount)}
                      </span>
                    </p>
                  </div>

                  {isOwner && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditExpense(expense)}
                        className="text-xs px-3 py-2 rounded-lg bg-[#1C2521] hover:bg-[#26332D] text-slate-300 transition cursor-pointer"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteExpense(expense.id)}
                        className="text-xs px-3 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>

                {listing && (
                  <div className="rounded-lg border border-[#34443C] bg-[#141A18] p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-emerald-400">
                        Marketplace Listing
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {listing.listingType || "Business"}
                      </span>
                    </div>

                    <h4 className="text-white font-semibold">
                      {listing.title}
                    </h4>

                    {listing.location && (
                      <p className="text-xs text-slate-500">
                        Location: {listing.location}
                      </p>
                    )}

                    {listing.description && (
                      <p className="text-sm text-slate-300">
                        {listing.description}
                      </p>
                    )}

                    {listing.price != null && (
                      <p className="text-sm text-emerald-400 font-medium">
                        ₱{formatCurrency(listing.price)}
                      </p>
                    )}

                    {listing.imageUrl && (
                      <img
                        src={listing.imageUrl}
                        alt={listing.title}
                        className="w-full max-h-64 object-cover rounded-lg"
                      />
                    )}

                    {listing.externalUrl && (
                      <a
                        href={listing.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-xs text-emerald-400 hover:text-emerald-300 underline"
                      >
                        Visit Business Website
                      </a>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-3 border-t border-[#252D29]">
                  {expense.shares.map((share) => {
                    const isMine =
                      Number(share.memberUserId) === Number(currentUserId) &&
                      share.memberUserId !== null;

                    const cardClass = `flex items-center justify-between gap-2 px-3 py-3 rounded-lg border text-xs ${
                      share.isPaid
                        ? "bg-emerald-500/5 border-emerald-500/20 text-emerald-300"
                        : "bg-[#141A18] border-[#252D29] text-slate-300"
                    } ${isMine ? "ring-1 ring-emerald-600/60" : ""}`;

                    return (
                      <div key={share.id} className={cardClass}>
                        <span>
                          <strong className="font-medium">
                            {share.memberName}
                          </strong>

                          {isMine ? " (You)" : ""}
                          {" — "}₱{formatCurrency(share.amount)}

                          {share.isPaid && share.paymentMethod && (
                            <span className="ml-1.5 text-[11px] text-emerald-400/80">
                              ({share.paymentMethod})
                            </span>
                          )}

                          <span className="block mt-1 text-[11px] text-slate-500">
                            {share.isPaid
                              ? "Payment confirmed"
                              : "Awaiting payment"}
                          </span>
                        </span>

                        {share.isPaid ? (
                          <span className="font-semibold text-emerald-400 whitespace-nowrap">
                            Paid ✓
                          </span>
                        ) : isMine ? (
                          <button
                            type="button"
                            onClick={() =>
                              onPayShare(expense.id, share.id)
                            }
                            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-white font-semibold transition cursor-pointer whitespace-nowrap"
                          >
                            Pay Now
                          </button>
                        ) : (
                          <span className="font-semibold text-amber-400">
                            Unpaid
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}