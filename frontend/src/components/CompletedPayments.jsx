import { useEffect, useState } from "react";
import { getCompletedPayments } from "../services/api";
import { formatCurrency } from "../config/constants";

export default function CompletedPayments({ token }) {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadPayments() {
      try {
        setLoading(true);
        setError("");

        const data = await getCompletedPayments(token);
        setPayments(data.payments || []);
      } catch (err) {
        setError(err.message || "Failed to load completed payments.");
      } finally {
        setLoading(false);
      }
    }

    if (token) loadPayments();
  }, [token]);

  if (loading) {
    return <p className="text-slate-400">Loading completed payments...</p>;
  }

  if (error) {
    return <p className="text-red-400">{error}</p>;
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-white">
          Completed Payments
        </h2>
        <p className="text-sm text-slate-400">
          Fully funded ambagans and Marketplace orders.
        </p>
      </div>

      {payments.length === 0 ? (
        <div className="rounded-xl border border-slate-800 p-6 text-center">
          <p className="text-slate-400">No completed payments yet.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {payments.map((payment) => (
            <div
              key={payment.id}
              className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-3"
            >
              <div className="flex flex-wrap justify-between gap-2">
                <h3 className="font-semibold text-white">
                  {payment.title}
                </h3>
                <span className="text-xs rounded-full bg-emerald-500/10 px-3 py-1 text-emerald-400">
                  Fully Funded
                </span>
              </div>

              <p className="text-sm text-slate-400">
                {payment.listingTitle || "Custom Bill"}
              </p>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-slate-500">Total Amount</p>
                  <p className="text-white">
                    {formatCurrency(Number(payment.totalAmount || 0))}
                  </p>
                </div>

                <div>
                  <p className="text-slate-500">Collected</p>
                  <p className="text-white">
                    {formatCurrency(Number(payment.totalPaid || 0))}
                  </p>
                </div>

                <div>
                  <p className="text-slate-500">Paid Shares</p>
                  <p className="text-white">
                    {payment.paidShares || 0} / {payment.totalShares || 0}
                  </p>
                </div>

                <div>
                  <p className="text-slate-500">Payout Status</p>
                  <p className="text-amber-400">
                    {payment.payoutStatus || "Not yet processed"}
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