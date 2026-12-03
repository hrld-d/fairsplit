
import { useEffect, useState } from "react";
import { getCompletedPayments } from "../services/api";
import { formatCurrency } from "../config/constants";

function getOrderStatus(status) {
  const statuses = {
    awaiting_approval: {
      label: "Waiting for Approval",
      color: "text-amber-400",
    },
    awaiting_payment: {
      label: "Awaiting Payment",
      color: "text-amber-400",
    },
    processing: {
      label: "Being Processed",
      color: "text-sky-400",
    },
    confirmed: {
      label: "Ready",
      color: "text-emerald-400",
    },
    completed: {
      label: "Completed",
      color: "text-emerald-400",
    },
    rejected: {
      label: "Rejected",
      color: "text-rose-400",
    },
    cancelled: {
      label: "Cancelled",
      color: "text-rose-400",
    },
    not_created: {
      label: "Order Not Created",
      color: "text-amber-400",
    },
  };

  return statuses[status] || {
    label: "Not Applicable",
    color: "text-gray-400",
  };
}

function getPayoutStatus(status) {
  const statuses = {
    "Ready for Payout": {
      label: "Ready for Payout",
      color: "text-amber-400",
    },
    Pending: {
      label: "Pending",
      color: "text-amber-400",
    },
    Processing: {
      label: "Processing",
      color: "text-sky-400",
    },
    Completed: {
      label: "Completed",
      color: "text-emerald-400",
    },
    Failed: {
      label: "Failed",
      color: "text-rose-400",
    },
    Refunded: {
      label: "Refunded",
      color: "text-purple-400",
    },
    "Not yet processed": {
      label: "Not yet processed",
      color: "text-gray-400",
    },
  };

  return statuses[status] || statuses["Not yet processed"];
}

function OrderTimeline({ status }) {
  const steps = [
    "Submitted",
    "Processing",
    "Ready",
    "Completed",
  ];

  const statusIndex = {
    awaiting_approval: 0,
    processing: 1,
    confirmed: 2,
    completed: 3,
  };

  if (status === "rejected" || status === "cancelled") {
    return (
      <p className="text-sm font-semibold text-rose-400">
        Order {status}
      </p>
    );
  }

  if (status === "awaiting_payment" || status === "not_created") {
    return (
      <p className="text-sm font-semibold text-amber-400">
        {status === "not_created"
          ? "Marketplace order has not been created."
          : "Awaiting Payment"}
      </p>
    );
  }

  const currentIndex = statusIndex[status] ?? 0;

  return (
    <div className="grid grid-cols-4 gap-2">
      {steps.map((step, index) => {
        const completed = index <= currentIndex;

        return (
          <div key={step} className="space-y-2">
            <div
              className={`h-1.5 rounded-full ${
                completed ? "bg-emerald-500" : "bg-[#303B35]"
              }`}
            />

            <p
              className={`text-xs text-center ${
                completed ? "text-emerald-400" : "text-gray-500"
              }`}
            >
              {step}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export default function CompletedPayments({ token }) {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPayments(showLoading = false) {
      try {
        if (showLoading && active) setLoading(true);
        if (active) setError("");

        const data = await getCompletedPayments(token);

        if (active) {
          setPayments(data.payments || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Failed to load completed payments.");
        }
      } finally {
        if (showLoading && active) setLoading(false);
      }
    }

    if (!token) {
      setLoading(false);
      return;
    }

    loadPayments(true);

    const interval = setInterval(() => {
      loadPayments();
    }, 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [token]);

  if (loading) {
    return (
      <p className="text-sm text-gray-400">
        Loading completed payments...
      </p>
    );
  }

  if (error) {
    return (
      <p className="text-sm text-rose-400">{error}</p>
    );
  }

  const displayedPayments = payments.slice(0, 5);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-white">
          Completed Payments
        </h2>
        <p className="text-sm text-gray-400">
          Fully funded ambagans and Marketplace orders.
        </p>
      </div>

      {payments.length === 0 ? (
        <div className="rounded-xl border border-[#252D29] bg-[#141A18] p-8 text-center">
          <p className="text-sm text-gray-400">
            No completed payments yet.
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4">
            {displayedPayments.map((payment) => {
              const orderStatus = getOrderStatus(payment.orderStatus);
              const payoutStatus = getPayoutStatus(payment.payoutStatus);

              const totalAmount = Number(payment.totalAmount || 0);
              const totalPaid = Number(payment.totalPaid || 0);
              const fullyFunded =
                totalAmount > 0 &&
                totalPaid >= totalAmount &&
                Number(payment.paidShares || 0) ===
                  Number(payment.totalShares || 0);

              return (
                <div
                  key={payment.id}
                  className="rounded-xl border border-[#252D29] bg-[#141A18] p-5 space-y-4"
                >
                  <div className="flex flex-wrap justify-between items-start gap-3">
                    <h3 className="font-semibold text-white">
                      {payment.title}
                    </h3>

                    <span
                      className={`text-xs font-medium rounded-md px-3 py-1 ${
                        fullyFunded
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-amber-500/10 text-amber-400"
                      }`}
                    >
                      {fullyFunded ? "Fully Funded" : "Funding Incomplete"}
                    </span>
                  </div>

                  <p className="text-sm text-gray-400">
                    {payment.listingTitle || "Custom Bill"}
                  </p>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-5 text-sm">
                    <div>
                      <p className="text-xs text-gray-500 mb-1">
                        Total Amount
                      </p>
                      <p className="text-white font-medium">
                        ₱{formatCurrency(totalAmount)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500 mb-1">
                        Collected
                      </p>
                      <p className="text-emerald-400 font-medium">
                        ₱{formatCurrency(totalPaid)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500 mb-1">
                        Paid Shares
                      </p>
                      <p className="text-white font-medium">
                        {payment.paidShares || 0} / {payment.totalShares || 0}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500 mb-1">
                        Order Status
                      </p>
                      <p className={`font-medium ${orderStatus.color}`}>
                        {orderStatus.label}
                      </p>
                    </div>

                    {payment.orderStatus && (
                      <div className="col-span-2 border-t border-[#252D29] pt-4 space-y-4">
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                          Order Tracking
                        </p>

                        <OrderTimeline status={payment.orderStatus} />

                        <p className={`text-sm font-medium ${orderStatus.color}`}>
                          {orderStatus.label}
                        </p>
                      </div>
                    )}

                    <div className="col-span-2 border-t border-[#252D29] pt-4">
                      <p className="text-xs text-gray-500 mb-1">
                        Payout Status
                      </p>
                      <p className={`font-medium ${payoutStatus.color}`}>
                        {payoutStatus.label}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {payments.length > 5 && (
            <p className="text-center text-sm text-gray-500">
              Showing 5 of {payments.length} purchase histories.
            </p>
          )}
        </>
      )}
    </section>
  );
}
