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
  const inputClass =
    "w-full rounded-lg bg-[#0B0F0E] border border-[#252D29] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-600";

  const selectClass =
    "w-full rounded-lg bg-[#0B0F0E] border border-[#252D29] px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-emerald-600";

  const labelClass = "block text-xs text-slate-400 mb-1.5";

  const hasFriends = friends.length > 0;
  const hasUnlinkedNonOwner = members.some(
    (member, idx) => idx !== 0 && !member.memberUserId
  );

  return (
    <section className="rounded-xl bg-[#141A18] border border-[#252D29] p-6">
      <div className="flex items-center justify-between mb-5">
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
        <div className="mb-5 rounded-lg border border-[#34443C] bg-[#0B0F0E] p-4">
          <p className="text-xs text-emerald-400 mb-2">
            Marketplace Listing
          </p>

          <h3 className="text-white font-semibold">
            {selectedListing.title}
          </h3>

          {selectedListing.location && (
            <p className="text-xs text-slate-500 mt-1">
              {selectedListing.location}
            </p>
          )}

          {selectedListing.description && (
            <p className="text-sm text-slate-300 mt-2">
              {selectedListing.description}
            </p>
          )}

          <p className="text-sm text-emerald-400 mt-2 font-medium">
            ₱{Number(selectedListing.price || 0).toLocaleString("en-PH", {
              minimumFractionDigits: 2,
            })}
          </p>

          {selectedListing.listing_type === "rental" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <label className={labelClass}>
                  Rental Start Date
                </label>
                <input
                  type="date"
                  value={rentalStartDate}
                  onChange={(e) => setRentalStartDate(e.target.value)}
                  required
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>
                  Rental End Date
                </label>
                <input
                  type="date"
                  min={rentalStartDate || undefined}
                  value={rentalEndDate}
                  onChange={(e) => setRentalEndDate(e.target.value)}
                  required
                  className={inputClass}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {formError && (
        <div className="mb-4 rounded-lg bg-rose-500/10 border border-rose-500/20 px-4 py-3 text-sm text-rose-300">
          {formError}
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className={labelClass}>Bill Title</label>
            <input
              type="text"
              placeholder="e.g., Meralco Electric Bill"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className={selectClass}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Total Amount (₱)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={totalAmount}
              onChange={(e) => onTotalAmountChange(e.target.value)}
              required
              className={inputClass}
            />
          </div>
        </div>

        {galas.length > 0 && (
          <div>
            <label className={labelClass}>
              Gala (optional)
            </label>
            <select
              value={galaId}
              onChange={(e) => onGalaChange(e.target.value)}
              className={selectClass}
            >
              <option value="">No gala</option>
              {galas.map((g) => (
                <option key={g.id} value={g.id}>
                  🎉 {g.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Picking a gala fills in its members. They get notified when you save.
            </p>
          </div>
        )}

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-sm font-medium text-slate-200">
                Member Shares
              </span>
              {!hasFriends && (
                <p className="text-xs text-amber-400 mt-0.5">
                  You don&apos;t have any friends yet. Add a friend in the Friends tab before adding members.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSplitModeChange("equal")}
                className={`text-xs px-3 py-2 rounded-lg border transition cursor-pointer ${
                  splitMode === "equal"
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "bg-[#0B0F0E] border-[#252D29] text-slate-400 hover:text-white"
                }`}
              >
                Split Equally
              </button>

              <button
                type="button"
                onClick={() => onSplitModeChange("custom")}
                className={`text-xs px-3 py-2 rounded-lg border transition cursor-pointer ${
                  splitMode === "custom"
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "bg-[#0B0F0E] border-[#252D29] text-slate-400 hover:text-white"
                }`}
              >
                Custom Amounts
              </button>

              <button
                type="button"
                disabled={!hasFriends}
                onClick={() => onAddMember("")}
                title={
                  hasFriends
                    ? "Add a friend to this shared bill"
                    : "Add a friend first to add members"
                }
                className="text-xs px-3 py-2 rounded-lg bg-[#1C2521] hover:bg-[#26332D] disabled:opacity-40 disabled:cursor-not-allowed text-slate-200 border border-[#252D29] transition cursor-pointer"
              >
                + Add Member
              </button>
            </div>
          </div>

          <datalist id="fairsplit-friends-list">
            {friends.map((friend) => {
              const label = friend.username || friend.name || "";
              return (
                <option key={friend.friendUserId} value={label}>
                  {friend.name && friend.username && friend.name !== friend.username
                    ? `${friend.name} (@${friend.username})`
                    : label}
                </option>
              );
            })}
          </datalist>

          <div className="space-y-3">
            {members.map((member, idx) => {
              const isOwner = idx === 0;
              const isLinked = Boolean(member.memberUserId);

              return (
                <div
                  key={idx}
                  className="rounded-lg border border-[#252D29] bg-[#0B0F0E] p-3 space-y-2 sm:space-y-0 sm:flex sm:items-center sm:gap-2"
                >
                  <div className="flex-1 flex flex-col sm:flex-row gap-2 min-w-0">
                    <div className="flex-1 min-w-0">
                      {isOwner ? (
                        <div className="w-full rounded-lg bg-[#141A18] border border-emerald-600/30 px-3 py-2 text-sm text-emerald-400">
                          {member.memberName} (You - Owner)
                        </div>
                      ) : (
                        <div>
                          <input
                            type="text"
                            list="fairsplit-friends-list"
                            placeholder="Type a friend's username or name..."
                            value={member.memberName}
                            onChange={(e) =>
                              onMemberChange(idx, "memberName", e.target.value)
                            }
                            required
                            className={inputClass}
                          />
                          {!isLinked && String(member.memberName || "").trim() !== "" && (
                            <p className="text-[11px] text-rose-400 mt-1">
                              Not in your friends list. Type an exact friend&apos;s username or name.
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {isOwner ? (
                      <div className="w-full sm:w-44 rounded-lg bg-[#141A18] border border-[#252D29] px-3 py-2 text-xs text-slate-500">
                        Your account
                      </div>
                    ) : (
                      <select
                        value={member.memberUserId || ""}
                        onChange={(e) =>
                          onMemberChange(idx, "memberUserId", e.target.value)
                        }
                        required
                        className="w-full sm:w-44 rounded-lg bg-[#0B0F0E] border border-[#252D29] px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-emerald-600"
                      >
                        <option value="">Select friend...</option>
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

                  {isLinked && (
                    <span className="px-2 py-2 text-[11px] text-emerald-400 shrink-0">
                      ✓ Linked
                    </span>
                  )}

                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Share amount"
                    value={member.amount}
                    onChange={(e) =>
                      onMemberChange(idx, "amount", e.target.value)
                    }
                    required
                    className="w-full sm:w-36 rounded-lg bg-[#0B0F0E] border border-[#252D29] px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-600"
                  />

                  <select
                    value={member.paymentMethod || defaultPaymentMethod}
                    onChange={(e) =>
                      onMemberChange(idx, "paymentMethod", e.target.value)
                    }
                    className="w-full sm:w-36 rounded-lg bg-[#0B0F0E] border border-[#252D29] px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-emerald-600"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#141A18] border border-[#252D29] text-xs text-slate-300 cursor-pointer">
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

                  {!isOwner && (
                    <button
                      type="button"
                      onClick={() => onRemoveMember(idx)}
                      className="px-3 py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs border border-rose-500/20 transition cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-[#252D29]">
          <button
            type="submit"
            disabled={submitting || hasUnlinkedNonOwner}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2.5 text-sm font-medium text-white transition cursor-pointer"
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