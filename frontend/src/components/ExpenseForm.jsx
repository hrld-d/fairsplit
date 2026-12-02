
import { CATEGORIES, PAYMENT_METHODS } from "../config/constants";

export default function ExpenseForm({
  rentalStartDate,
  setRentalStartDate,
  rentalEndDate,
  setRentalEndDate,
  editingId,
  friends = [],
  title,
  setTitle,
  category,
  setCategory,
  date,
  setDate,
  totalAmount,
  onTotalAmountChange,
  splitMode,
  onSplitModeChange,
  members,
  onAddMember,
  onRemoveMember,
  onMemberChange,
  defaultPaymentMethod,
  selectedListing,
  galas = [],
  galaId = "",
  onGalaChange = () => {},
  formError,
  submitting,
  onSubmit,
  onCancelEdit,
}) {
  return (
    <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-white">
          {editingId ? "Edit Shared Bill" : "Add New Shared Bill"}
        </h2>

        {editingId && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
          >
            Cancel Edit
          </button>
        )}
      </div>

      {selectedListing && (
        <div className="mb-5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4">
          <p className="text-xs text-indigo-300 mb-1">
            Marketplace Listing
          </p>
          <h3 className="text-white font-semibold">
            {selectedListing.title}
          </h3>

          {selectedListing.location && (
            <p className="text-xs text-slate-400 mt-1">
              {selectedListing.location}
            </p>
          )}

          {selectedListing.description && (
            <p className="text-sm text-slate-300 mt-2">
              {selectedListing.description}
            </p>
          )}

          <p className="text-sm text-indigo-300 mt-2">
            ₱{Number(selectedListing.price || 0).toLocaleString("en-PH", {
              minimumFractionDigits: 2,
            })}
          </p>

          {selectedListing.listing_type === "rental" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Rental Start Date
                </label>
                <input
                  type="date"
                  value={rentalStartDate}
                  onChange={(e) => setRentalStartDate(e.target.value)}
                  required
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Rental End Date
                </label>
                <input
                  type="date"
                  min={rentalStartDate || undefined}
                  value={rentalEndDate}
                  onChange={(e) => setRentalEndDate(e.target.value)}
                  required
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {formError && (
        <div className="mb-4 rounded-lg bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-sm text-rose-300">
          {formError}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Bill Title
            </label>
            <input
              type="text"
              placeholder="e.g., Meralco Electric Bill"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Total Amount (₱)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={totalAmount}
              onChange={(e) => onTotalAmountChange(e.target.value)}
              required
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {galas.length > 0 && (
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Gala (optional)
            </label>
            <select
              value={galaId}
              onChange={(e) => onGalaChange(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="">No gala</option>
              {galas.map((g) => (
                <option key={g.id} value={g.id}>
                  🎉 {g.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1">
              Picking a gala fills in its members. They get notified when you save.
            </p>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">
              Member Shares
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSplitModeChange("equal")}
                className={`text-xs px-2.5 py-1 rounded-md border cursor-pointer ${
                  splitMode === "equal"
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Split Equally
              </button>

              <button
                type="button"
                onClick={() => onSplitModeChange("custom")}
                className={`text-xs px-2.5 py-1 rounded-md border cursor-pointer ${
                  splitMode === "custom"
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Custom Amounts
              </button>

              <button
                type="button"
                onClick={() => onAddMember("")}
                className="text-xs px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
              >
                + Add Member
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {members.map((member, idx) => (
              <div
                key={idx}
                className="flex flex-col sm:flex-row gap-2"
              >
                <div className="flex-1 flex flex-col sm:flex-row gap-2">
                  <div className="flex-1 min-w-0">
                    {idx === 0 ? (
                      <div className="w-full rounded-lg bg-slate-800 border border-indigo-500/40 px-3 py-2 text-sm text-indigo-300">
                        {member.memberName} (You - Owner)
                      </div>
                    ) : (
                      <input
                        type="text"
                        placeholder="Member name"
                        value={member.memberName}
                        onChange={(e) =>
                          onMemberChange(idx, "memberName", e.target.value)
                        }
                        className="w-full min-w-0 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                      />
                    )}
                  </div>

                  {idx === 0 ? (
                    <div className="w-full sm:w-44 rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-slate-400">
                      Your account
                    </div>
                  ) : (
                    <select
                      value={member.memberUserId || ""}
                      onChange={(e) =>
                        onMemberChange(idx, "memberUserId", e.target.value)
                      }
                      className="w-full sm:w-44 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="">Unlinked member</option>
                      {friends.map((friend) => (
                        <option
                          key={friend.friendUserId}
                          value={friend.friendUserId}
                        >
                          @{friend.username}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {member.memberUserId && (
                  <span className="px-2 py-2 text-[11px] text-emerald-400">
                    ✓ Linked
                  </span>
                )}

                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Share amount"
                  value={member.amount}
                  onChange={(e) =>
                    onMemberChange(idx, "amount", e.target.value)
                  }
                  required
                  className="w-full sm:w-36 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />

                <select
                  value={member.paymentMethod || defaultPaymentMethod}
                  onChange={(e) =>
                    onMemberChange(idx, "paymentMethod", e.target.value)
                  }
                  className="w-full sm:w-36 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>

                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(member.isPaid)}
                    onChange={(e) =>
                      onMemberChange(idx, "isPaid", e.target.checked)
                    }
                    className="rounded accent-emerald-500"
                  />
                  Paid
                </label>

                {idx !== 0 && (
                  <button
                    type="button"
                    onClick={() => onRemoveMember(idx)}
                    className="px-3 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs border border-rose-500/20 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2.5 text-sm font-medium text-white cursor-pointer"
          >
            {submitting
              ? "Saving..."
              : editingId
              ? "Update Expense"
              : "Save Expense"}
          </button>
        </div>
      </form>
    </section>
  );
}
