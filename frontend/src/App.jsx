import { useEffect, useMemo, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/expenses";
const CATEGORIES = ["Electricity", "Water", "Internet", "Food", "Trip", "Other"];

function formatCurrency(amount) {
  return Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function App() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  // Form state (Create & Edit)
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Food");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [totalAmount, setTotalAmount] = useState("");
  const [splitMode, setSplitMode] = useState("equal"); // "equal" | "custom"
  const [members, setMembers] = useState([
    { memberName: "Felix", amount: "", isPaid: false },
    { memberName: "Alex", amount: "", isPaid: false },
  ]);
  const [submitting, setSubmitting] = useState(false);

  async function fetchExpenses() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        search,
        category: categoryFilter,
        status: statusFilter,
      });
      const res = await fetch(`${API_URL}?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to load expenses.");
      setExpenses(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Unable to connect to backend.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchExpenses();
  }, [search, categoryFilter, statusFilter]);

  function applyEqualSplit(nextTotal, nextMembers) {
    const amt = Number(nextTotal);
    const count = nextMembers.length;
    if (!amt || amt <= 0 || count === 0) {
      return nextMembers.map((m) => ({ ...m, amount: "" }));
    }
    const baseShare = Number((amt / count).toFixed(2));
    const remainder = Number((amt - baseShare * count).toFixed(2));

    return nextMembers.map((m, idx) => ({
      ...m,
      amount: idx === 0 ? (baseShare + remainder).toFixed(2) : baseShare.toFixed(2),
    }));
  }

  function handleTotalAmountChange(value) {
    setTotalAmount(value);
    if (splitMode === "equal") {
      setMembers((prev) => applyEqualSplit(value, prev));
    }
  }

  function handleSplitModeChange(mode) {
    setSplitMode(mode);
    if (mode === "equal") {
      setMembers((prev) => applyEqualSplit(totalAmount, prev));
    }
  }

  function handleAddMember() {
    const updated = [...members, { memberName: "", amount: "", isPaid: false }];
    setMembers(splitMode === "equal" ? applyEqualSplit(totalAmount, updated) : updated);
  }

  function handleRemoveMember(index) {
    if (members.length <= 1) return;
    const updated = members.filter((_, idx) => idx !== index);
    setMembers(splitMode === "equal" ? applyEqualSplit(totalAmount, updated) : updated);
  }

  function handleMemberChange(index, field, value) {
    const updated = members.map((m, idx) =>
      idx === index ? { ...m, [field]: value } : m
    );
    if (field === "amount") {
      setSplitMode("custom");
    }
    setMembers(updated);
  }

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setCategory("Food");
    setDate(new Date().toISOString().slice(0, 10));
    setTotalAmount("");
    setSplitMode("equal");
    setMembers([
      { memberName: "Felix", amount: "", isPaid: false },
      { memberName: "Alex", amount: "", isPaid: false },
    ]);
    setFormError("");
  }

  function startEdit(expense) {
    setEditingId(expense.id);
    setTitle(expense.title);
    setCategory(expense.category);
    setDate(expense.date);
    setTotalAmount(String(expense.totalAmount));
    setSplitMode("custom");
    setMembers(
      expense.shares.map((s) => ({
        id: s.id,
        memberName: s.memberName,
        amount: String(s.amount),
        isPaid: Boolean(s.isPaid),
        paidAt: s.paidAt || null,
      }))
    );
    setFormError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    setSubmitting(true);

    const payload = {
      title,
      category,
      date,
      totalAmount: Number(totalAmount),
      shares: members.map((m) => ({
        id: m.id,
        memberName: m.memberName,
        amount: Number(m.amount),
        isPaid: Boolean(m.isPaid),
        paidAt: m.paidAt || null,
      })),
    };

    try {
      const url = editingId ? `${API_URL}/${editingId}` : API_URL;
      const method = editingId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.message || "Could not save expense.");
        return;
      }

      resetForm();
      await fetchExpenses();
    } catch {
      setFormError("Network error while saving expense.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleShare(expenseId, shareId) {
    try {
      const res = await fetch(`${API_URL}/${expenseId}/shares/${shareId}`, {
        method: "PATCH",
      });
      if (res.ok) {
        await fetchExpenses();
      }
    } catch {
      setError("Failed to update payment status.");
    }
  }

  async function handleDelete(expenseId) {
    try {
      const res = await fetch(`${API_URL}/${expenseId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        if (editingId === expenseId) resetForm();
        await fetchExpenses();
      }
    } catch {
      setError("Failed to delete expense.");
    }
  }

  const { totalShared, totalCollected, totalPending, memberBalances } = useMemo(() => {
    let shared = 0;
    let collected = 0;
    let pending = 0;
    const balanceMap = new Map();

    for (const exp of expenses) {
      shared += Number(exp.totalAmount || 0);
      for (const share of exp.shares || []) {
        const rawName = (share.memberName || "Unnamed").trim();
        const key = rawName.toLowerCase();
        const amt = Number(share.amount || 0);

        if (!balanceMap.has(key)) {
          balanceMap.set(key, {
            memberName: rawName,
            totalShare: 0,
            paid: 0,
            remaining: 0,
          });
        }
        const entry = balanceMap.get(key);
        entry.totalShare += amt;

        if (share.isPaid) {
          collected += amt;
          entry.paid += amt;
        } else {
          pending += amt;
          entry.remaining += amt;
        }
      }
    }

    return {
      totalShared: shared,
      totalCollected: collected,
      totalPending: pending,
      memberBalances: Array.from(balanceMap.values()),
    };
  }, [expenses]);

  function handleExportCsv() {
    const rows = [
      [
        "Expense ID",
        "Title",
        "Category",
        "Date",
        "Bill Total",
        "Bill Status",
        "Member",
        "Share Amount",
        "Paid",
      ],
    ];

    for (const exp of expenses) {
      for (const share of exp.shares || []) {
        rows.push([
          exp.id,
          `"${String(exp.title).replace(/"/g, '""')}"`,
          exp.category,
          exp.date,
          Number(exp.totalAmount || 0).toFixed(2),
          exp.status,
          `"${String(share.memberName).replace(/"/g, '""')}"`,
          Number(share.amount || 0).toFixed(2),
          share.isPaid ? "Yes" : "No",
        ]);
      }
    }

    const csvContent = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `fairsplit-expenses-${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">FairSplit</h1>
            <p className="text-sm text-slate-400 mt-1">
              Group Expense and Shared Bill Tracker
            </p>
          </div>
          <span className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 w-fit">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            API Connected (:5000)
          </span>
        </header>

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

        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">
              {editingId ? "Edit Shared Bill" : "Add New Shared Bill"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {formError && (
            <div className="mb-4 rounded-lg bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-sm text-rose-300">
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Bill Title</label>
                <input
                  type="text"
                  placeholder="e.g., Meralco Electric Bill"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Category</label>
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
                <label className="block text-xs text-slate-400 mb-1">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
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
                  onChange={(e) => handleTotalAmountChange(e.target.value)}
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300">Member Shares</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSplitModeChange("equal")}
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
                    onClick={() => handleSplitModeChange("custom")}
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
                    onClick={handleAddMember}
                    className="text-xs px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
                  >
                    + Add Member
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {members.map((member, idx) => (
                  <div key={idx} className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      placeholder="Member name"
                      value={member.memberName}
                      onChange={(e) => handleMemberChange(idx, "memberName", e.target.value)}
                      className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Share amount"
                      value={member.amount}
                      onChange={(e) => handleMemberChange(idx, "amount", e.target.value)}
                      className="w-full sm:w-40 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                    <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(member.isPaid)}
                        onChange={(e) => handleMemberChange(idx, "isPaid", e.target.checked)}
                        className="rounded accent-emerald-500"
                      />
                      Paid
                    </label>
                    {members.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(idx)}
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

        <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">Shared Bills</h2>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Search title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500"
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
                className="rounded-lg bg-slate-950 border border-slate-700 px-3 py-1.5 text-sm text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Settled">Settled</option>
              </select>
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={expenses.length === 0}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
              >
                Export CSV
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-300">
              {error}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-slate-400 py-4">Loading expenses...</p>
          ) : expenses.length === 0 ? (
            <p className="text-sm text-slate-400 py-4">
              No shared expenses match your current filters.
            </p>
          ) : (
            <div className="space-y-4">
              {expenses.map((expense) => (
                <div
                  key={expense.id}
                  className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="font-semibold text-white text-base">
                          {expense.title}
                        </h3>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                          {expense.category}
                        </span>
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                            expense.status === "Settled"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-amber-500/15 text-amber-400"
                          }`}
                        >
                          {expense.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        Date: {expense.date} • Total:{" "}
                        <span className="text-slate-200 font-medium">
                          ₱{formatCurrency(expense.totalAmount)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(expense)}
                        className="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(expense.id)}
                        className="text-xs px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-2 border-t border-slate-800/80">
                    {expense.shares.map((share) => (
                      <button
                        key={share.id}
                        type="button"
                        onClick={() => handleToggleShare(expense.id, share.id)}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs text-left transition cursor-pointer ${
                          share.isPaid
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                            : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600"
                        }`}
                      >
                        <span>
                          <strong className="font-medium">{share.memberName}</strong> — ₱
                          {formatCurrency(share.amount)}
                        </span>
                        <span className="font-semibold">
                          {share.isPaid ? "Paid ✓" : "Unpaid"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}