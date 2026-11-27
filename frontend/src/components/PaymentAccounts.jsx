
import { useEffect, useState } from "react";
import {
  getPaymentAccounts,
  addPaymentAccount,
  deletePaymentAccount,
} from "../services/api";

const INITIAL_FORM = {
  paymentMethod: "GCash",
  accountName: "",
  accountNumber: "",
  bankName: "",
};

export default function PaymentAccounts({ token }) {
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadAccounts() {
    setLoading(true);
    setError("");

    try {
      const data = await getPaymentAccounts(token);
      setAccounts(data);
    } catch (err) {
      setError(err.message || "Failed to load payment accounts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAccounts();
  }, [token]);

  function handleChange(e) {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (
      !form.accountName.trim() ||
      !form.accountNumber.trim()
    ) {
      setError("Please complete all required fields.");
      return;
    }

    if (
      form.paymentMethod === "Bank Transfer" &&
      !form.bankName.trim()
    ) {
      setError("Please enter your bank name.");
      return;
    }

    setSaving(true);

    try {
      await addPaymentAccount(token, form);

      setForm(INITIAL_FORM);
      setSuccess("Payment account added successfully.");

      await loadAccounts();
    } catch (err) {
      setError(err.message || "Failed to add payment account.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this payment account?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await deletePaymentAccount(token, id);
      setSuccess("Payment account deleted successfully.");
      await loadAccounts();
    } catch (err) {
      setError(err.message || "Failed to delete payment account.");
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-white">
          Payment Accounts
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Manage your GCash, Maya, and bank accounts for receiving ambagan payments.
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <h3 className="text-lg font-semibold text-white mb-4">
          Add Payment Account
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-slate-300 mb-2">
              Payment Method
            </label>

            <select
              name="paymentMethod"
              value={form.paymentMethod}
              onChange={handleChange}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-3 text-white focus:outline-none focus:border-indigo-500"
            >
              <option value="GCash">GCash</option>
              <option value="Maya">Maya</option>
              <option value="Bank Transfer">Bank Transfer</option>
            </select>
          </div>

          {form.paymentMethod === "Bank Transfer" && (
            <div>
              <label className="block text-sm text-slate-300 mb-2">
                Bank Name
              </label>

              <input
                type="text"
                name="bankName"
                value={form.bankName}
                onChange={handleChange}
                placeholder="e.g. BDO, BPI, UnionBank"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-sm text-slate-300 mb-2">
              Account Name
            </label>

            <input
              type="text"
              name="accountName"
              value={form.accountName}
              onChange={handleChange}
              placeholder="Enter account holder name"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-2">
              {form.paymentMethod === "Bank Transfer"
                ? "Account Number"
                : "Mobile Number"}
            </label>

            <input
              type="text"
              name="accountNumber"
              value={form.accountNumber}
              onChange={handleChange}
              placeholder={
                form.paymentMethod === "Bank Transfer"
                  ? "Enter bank account number"
                  : "09XXXXXXXXX"
              }
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
              required
            />
          </div>

          {error && (
            <p className="text-sm text-red-400">{error}</p>
          )}

          {success && (
            <p className="text-sm text-emerald-400">{success}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto px-5 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium cursor-pointer"
          >
            {saving ? "Saving..." : "Add Payment Account"}
          </button>
        </form>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <h3 className="text-lg font-semibold text-white mb-4">
          Saved Payment Accounts
        </h3>

        {loading ? (
          <p className="text-sm text-slate-400">
            Loading payment accounts...
          </p>
        ) : accounts.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-slate-300 font-medium">
              No payment accounts yet.
            </p>
            <p className="text-sm text-slate-500 mt-1">
              Add an account so your friends know where to send their contributions.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {accounts.map((account) => (
              <div
                key={account.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-slate-800 rounded-xl p-4"
              >
                <div>
                  <p className="font-semibold text-white">
                    {account.paymentMethod}
                  </p>

                  {account.bankName && (
                    <p className="text-sm text-indigo-300 mt-1">
                      {account.bankName}
                    </p>
                  )}

                  <p className="text-sm text-slate-300 mt-1">
                    {account.accountName}
                  </p>

                  <p className="text-sm text-slate-400">
                    {account.accountNumber}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(account.id)}
                  className="text-sm px-4 py-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
