
import { useCallback, useEffect, useState } from "react";

const API = "http://localhost:5000/api/business/orders";

const money = (amount) =>
  `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const statusInfo = {
  awaiting_approval: {
    label: "Awaiting Approval",
    color: "#b45309",
    bg: "#fef3c7",
  },
  processing: {
    label: "Processing",
    color: "#1d4ed8",
    bg: "#dbeafe",
  },
  confirmed: {
    label: "READY",
    color: "#047857",
    bg: "#d1fae5",
  },
  completed: {
    label: "Completed",
    color: "#166534",
    bg: "#dcfce7",
  },
  rejected: {
    label: "Rejected",
    color: "#b91c1c",
    bg: "#fee2e2",
  },
  cancelled: {
    label: "Cancelled",
    color: "#64748b",
    bg: "#f1f5f9",
  },
};

export default function BusinessOrders({ token }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updating, setUpdating] = useState(null);

  const loadOrders = useCallback(async () => {
    if (!token) {
      setError("Please log in again.");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      setLoading(true);
      setError("");

      const response = await fetch(API, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not load orders.");
      }

      if (!Array.isArray(data)) {
        throw new Error("Invalid server response.");
      }

      setOrders(data);
    } catch (err) {
      setError(
        err.name === "AbortError"
          ? "Request timed out. Please check your server."
          : err.message
      );
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, [token]);

  async function updateStatus(id, status) {
    const messages = {
      processing: "Approve this order?",
      confirmed: "Mark this order as ready?",
      completed: "Mark this order as completed?",
      rejected: "Reject this order?",
    };

    if (!window.confirm(messages[status])) return;

    try {
      setUpdating(id);
      setError("");

      const response = await fetch(`${API}/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not update order.");
      }

      await loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdating(null);
    }
  }

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const activeOrders = orders.filter(
    (order) =>
      !["confirmed", "completed", "rejected", "cancelled"].includes(
        order.order_status
      )
  );

  const finishedOrders = orders.filter(
    (order) =>
      ["confirmed", "completed", "rejected", "cancelled"].includes(
        order.order_status
      )
  );

  const completedCount = orders.filter(
    (order) =>
      ["confirmed", "completed"].includes(order.order_status)
  ).length;

  function renderOrder(order) {
    const total = Number(order.total_amount || 0);
    const paid = Number(order.totalPaid || 0);
    const remaining = Number(order.remainingBalance ?? total - paid);
    const progress =
      total > 0 ? Math.min((paid / total) * 100, 100) : 0;

    const status =
      statusInfo[order.order_status] || statusInfo.processing;

    const isUpdating = updating === order.order_id;

    return (
      <article key={order.order_id} style={styles.card}>
        <div style={styles.cardTop}>
          <div style={{ minWidth: 0 }}>
            <div style={styles.category}>
              {(order.listing_type || "Marketplace").toUpperCase()}
            </div>

            <h3 style={styles.listingTitle}>
              {order.listing_title}
            </h3>

            <p style={styles.muted}>
              Ambagan: {order.expense_title}
            </p>

            <p style={styles.muted}>
              Customer: <strong>{order.created_by_username}</strong>
            </p>
          </div>

          <span
            style={{
              ...styles.status,
              color: status.color,
              background: status.bg,
            }}
          >
            {status.label}
          </span>
        </div>

        {(order.listing_type === "rental" ||
          order.reservation_date ||
          order.reservation_time ||
          order.guest_count) && (
          <div style={styles.booking}>
            <h4 style={styles.sectionTitle}>Booking Details</h4>

            {order.listing_type === "rental" && (
              <>
                <p>Start: {order.rental_start_date || "Not specified"}</p>
                <p>End: {order.rental_end_date || "Not specified"}</p>
              </>
            )}

            {order.reservation_date && (
              <p>Date: {order.reservation_date}</p>
            )}

            {order.reservation_time && (
              <p>Time: {order.reservation_time}</p>
            )}

            {order.guest_count && (
              <p>Guests: {order.guest_count}</p>
            )}

            {order.customer_notes && (
              <p>Notes: {order.customer_notes}</p>
            )}
          </div>
        )}

        <div style={styles.payment}>
          <h4 style={styles.sectionTitle}>Payment Overview</h4>

          <div style={styles.summary}>
            <div>
              <span style={styles.summaryLabel}>Total</span>
              <strong>{money(total)}</strong>
            </div>

            <div>
              <span style={styles.summaryLabel}>Collected</span>
              <strong style={{ color: "#059669" }}>
                {money(paid)}
              </strong>
            </div>

            <div>
              <span style={styles.summaryLabel}>Remaining</span>
              <strong style={{ color: "#dc2626" }}>
                {money(remaining)}
              </strong>
            </div>
          </div>

          <div style={styles.progressTrack}>
            <div
              style={{
                ...styles.progressBar,
                width: `${progress}%`,
              }}
            />
          </div>

          <p style={styles.progressLabel}>
            {progress.toFixed(0)}% payment collected
          </p>

          <h4 style={styles.sectionTitle}>Member Contributions</h4>

          {order.members?.length ? (
            order.members.map((member) => (
              <div key={member.id} style={styles.member}>
                <div>
                  <strong style={styles.memberName}>
                    {member.memberName}
                  </strong>

                  <span style={styles.paymentMethod}>
                    {member.paymentMethod ||
                      "Payment method not specified"}
                  </span>
                </div>

                <div style={{ textAlign: "right" }}>
                  <strong>{money(member.amount)}</strong>

                  <span
                    style={{
                      ...styles.paidLabel,
                      color: member.isPaid ? "#059669" : "#dc2626",
                    }}
                  >
                    {member.isPaid ? "PAID" : "UNPAID"}
                  </span>
                </div>
              </div>
            ))
          ) : (
            <p style={styles.muted}>
              No member contributions found.
            </p>
          )}
        </div>

        <div style={styles.actions}>
          {order.order_status === "awaiting_approval" && (
            <>
              <button
                style={styles.primaryButton}
                disabled={isUpdating}
                onClick={() =>
                  updateStatus(order.order_id, "processing")
                }
              >
                {isUpdating ? "Updating..." : "Approve Order"}
              </button>

              <button
                style={styles.dangerButton}
                disabled={isUpdating}
                onClick={() =>
                  updateStatus(order.order_id, "rejected")
                }
              >
                Reject
              </button>
            </>
          )}

          {order.order_status === "processing" && (
            <button
              style={styles.readyButton}
              disabled={isUpdating}
              onClick={() =>
                updateStatus(order.order_id, "confirmed")
              }
            >
              {isUpdating ? "Updating..." : "✓ Mark as Ready"}
            </button>
          )}

          {order.order_status === "confirmed" && (
            <button
              style={styles.completeButton}
              disabled={isUpdating}
              onClick={() =>
                updateStatus(order.order_id, "completed")
              }
            >
              {isUpdating
                ? "Updating..."
                : "✓ Mark as Completed"}
            </button>
          )}

          {order.order_status === "completed" && (
            <p style={styles.finished}>
              ✓ Order successfully completed
            </p>
          )}

          {order.order_status === "rejected" && (
            <p style={styles.rejected}>
              This order was rejected.
            </p>
          )}
        </div>
      </article>
    );
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <p style={styles.eyebrow}>BUSINESS MANAGEMENT</p>

          <h1 style={styles.title}>Business Orders</h1>

          <p style={styles.subtitle}>
            Manage bookings, monitor payments, and update order progress.
          </p>
        </div>

        <button
          style={styles.refreshButton}
          onClick={loadOrders}
          disabled={loading}
        >
          ↻ Refresh
        </button>
      </header>

      {error && (
        <div style={styles.error}>
          {error}
          <button
            style={styles.retryButton}
            onClick={loadOrders}
          >
            Retry
          </button>
        </div>
      )}

      <div style={styles.stats}>
        <div style={styles.statCard}>
          <span>Active Orders</span>
          <strong>{activeOrders.length}</strong>
        </div>

        <div style={styles.statCard}>
          <span>Ready / Completed</span>
          <strong>{completedCount}</strong>
        </div>

        <div style={styles.statCard}>
          <span>Total Collected</span>
          <strong>
            {money(
              orders.reduce(
                (sum, order) =>
                  sum + Number(order.totalPaid || 0),
                0
              )
            )}
          </strong>
        </div>
      </div>

      {loading ? (
        <div style={styles.empty}>
          Loading business orders...
        </div>
      ) : orders.length === 0 ? (
        <div style={styles.empty}>
          <h3>No Marketplace Orders Yet</h3>
          <p>Customer bookings will appear here once submitted.</p>
        </div>
      ) : (
        <>
          <section style={styles.section}>
            <h2 style={styles.sectionHeading}>Active Orders</h2>

            {activeOrders.length ? (
              <div style={styles.grid}>
                {activeOrders.map(renderOrder)}
              </div>
            ) : (
              <div style={styles.empty}>No active orders.</div>
            )}
          </section>

          <section style={styles.section}>
            <h2 style={styles.sectionHeading}>Order History</h2>

            {finishedOrders.length ? (
              <div style={styles.grid}>
                {finishedOrders.map(renderOrder)}
              </div>
            ) : (
              <div style={styles.empty}>
                No ready or completed orders yet.
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

const styles = {
  page: {
    maxWidth: "1250px",
    margin: "0 auto",
    padding: "32px 24px",
    fontFamily: "Inter, Arial, sans-serif",
    color: "#172033",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "18px",
    flexWrap: "wrap",
    marginBottom: "28px",
  },

  eyebrow: {
    fontSize: "11px",
    fontWeight: "800",
    letterSpacing: "1.5px",
    color: "#94a3b8",
    margin: "0 0 8px",
  },

  title: {
    fontSize: "30px",
    fontWeight: "800",
    letterSpacing: "-1px",
    margin: 0,
    color: "#ffffff",
  },

  subtitle: {
    color: "#cbd5e1",
    fontSize: "14px",
    marginTop: "8px",
  },

  refreshButton: {
    background: "#2563eb",
    color: "#fff",
    border: 0,
    borderRadius: "9px",
    padding: "11px 18px",
    fontWeight: "700",
    cursor: "pointer",
  },

  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "14px",
    marginBottom: "32px",
  },

  statCard: {
    background: "#fff",
    border: "1px solid #e5eaf1",
    borderRadius: "13px",
    padding: "19px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    color: "#64748b",
    fontSize: "13px",
    fontWeight: "600",
  },

  section: {
    marginBottom: "34px",
  },

  sectionHeading: {
    fontSize: "19px",
    fontWeight: "800",
    marginBottom: "16px",
    color: "#ffffff",
  },

  grid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(min(100%, 430px), 1fr))",
    gap: "18px",
  },

  card: {
    background: "#fff",
    border: "1px solid #e5eaf1",
    borderRadius: "15px",
    padding: "22px",
    boxShadow: "0 5px 18px rgba(15, 23, 42, 0.04)",
    minWidth: 0,
  },

  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "12px",
    flexWrap: "wrap",
  },

  category: {
    fontSize: "10px",
    fontWeight: "800",
    letterSpacing: "1.2px",
    color: "#64748b",
    marginBottom: "7px",
  },

  listingTitle: {
    fontSize: "20px",
    fontWeight: "800",
    letterSpacing: "-0.4px",
    margin: "0 0 8px",
  },

  muted: {
    color: "#64748b",
    fontSize: "13px",
    margin: "5px 0",
  },

  status: {
    borderRadius: "20px",
    padding: "7px 11px",
    fontSize: "11px",
    fontWeight: "800",
    whiteSpace: "nowrap",
  },

  booking: {
    background: "#f8fafc",
    borderRadius: "10px",
    padding: "13px",
    marginTop: "17px",
    color: "#475569",
    fontSize: "13px",
  },

  payment: {
    borderTop: "1px solid #edf0f4",
    marginTop: "20px",
    paddingTop: "16px",
  },

  sectionTitle: {
    fontSize: "13px",
    fontWeight: "800",
    margin: "8px 0 14px",
  },

  summary: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "8px",
    fontSize: "13px",
  },

  summaryLabel: {
    display: "block",
    color: "#64748b",
    fontSize: "11px",
    marginBottom: "7px",
  },

  progressTrack: {
    height: "8px",
    background: "#e9eef5",
    borderRadius: "20px",
    overflow: "hidden",
    marginTop: "17px",
  },

  progressBar: {
    height: "100%",
    background: "#10b981",
    borderRadius: "20px",
  },

  progressLabel: {
    textAlign: "right",
    color: "#64748b",
    fontSize: "11px",
    margin: "7px 0 17px",
  },

  member: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    borderTop: "1px solid #edf0f4",
    padding: "13px 0",
    fontSize: "13px",
  },

  memberName: {
    display: "block",
    fontWeight: "700",
  },

  paymentMethod: {
    display: "block",
    color: "#64748b",
    fontSize: "11px",
    marginTop: "5px",
  },

  paidLabel: {
    display: "block",
    fontSize: "10px",
    fontWeight: "800",
    marginTop: "5px",
  },

  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    borderTop: "1px solid #edf0f4",
    paddingTop: "17px",
    marginTop: "8px",
  },

  primaryButton: {
    flex: 1,
    background: "#2563eb",
    color: "#fff",
    border: 0,
    borderRadius: "9px",
    padding: "12px",
    fontWeight: "700",
    cursor: "pointer",
  },

  readyButton: {
    width: "100%",
    background: "#059669",
    color: "#fff",
    border: 0,
    borderRadius: "9px",
    padding: "13px",
    fontWeight: "800",
    cursor: "pointer",
  },

  completeButton: {
    width: "100%",
    background: "#172033",
    color: "#fff",
    border: 0,
    borderRadius: "9px",
    padding: "13px",
    fontWeight: "800",
    cursor: "pointer",
  },

  dangerButton: {
    background: "#fff",
    color: "#dc2626",
    border: "1px solid #fecaca",
    borderRadius: "9px",
    padding: "12px 18px",
    fontWeight: "700",
    cursor: "pointer",
  },

  finished: {
    color: "#047857",
    fontSize: "13px",
    fontWeight: "700",
  },

  rejected: {
    color: "#b91c1c",
    fontSize: "13px",
    fontWeight: "700",
  },

  empty: {
    background: "#fff",
    border: "1px solid #e5eaf1",
    borderRadius: "13px",
    padding: "32px",
    textAlign: "center",
    color: "#64748b",
  },

  error: {
    background: "#fee2e2",
    color: "#991b1b",
    padding: "14px",
    borderRadius: "10px",
    marginBottom: "18px",
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    flexWrap: "wrap",
  },

  retryButton: {
    border: 0,
    background: "transparent",
    color: "#991b1b",
    fontWeight: "800",
    cursor: "pointer",
  },
};
