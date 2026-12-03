
import { useCallback, useEffect, useState } from "react";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  "https://fairsplit-production-279ea377.up.railway.app";
const API = `${API_BASE}/api/business/orders`;

const money = (amount) =>
  `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const statusInfo = {
  awaiting_approval: {
    label: "Awaiting Approval",
    color: "#FBBF24",
    bg: "#292315",
  },
  processing: {
    label: "Processing",
    color: "#60A5FA",
    bg: "#172638",
  },
  confirmed: {
    label: "READY",
    color: "#34D399",
    bg: "#142C25",
  },
  completed: {
    label: "Completed",
    color: "#34D399",
    bg: "#142C25",
  },
  rejected: {
    label: "Rejected",
    color: "#F87171",
    bg: "#301B1B",
  },
  cancelled: {
    label: "Cancelled",
    color: "#94A3B8",
    bg: "#222A27",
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
              Customer: <strong style={styles.customerName}>{order.created_by_username}</strong>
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
              <strong style={styles.totalValue}>{money(total)}</strong>
            </div>

            <div>
              <span style={styles.summaryLabel}>Collected</span>
              <strong style={{ color: "#34D399" }}>
                {money(paid)}
              </strong>
            </div>

            <div>
              <span style={styles.summaryLabel}>Remaining</span>
              <strong style={{ color: "#F87171" }}>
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
                      color: member.isPaid ? "#34D399" : "#F87171",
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
          <strong style={styles.statValue}>{activeOrders.length}</strong>
        </div>

        <div style={styles.statCard}>
          <span>Ready / Completed</span>
          <strong style={styles.statValue}>{completedCount}</strong>
        </div>

        <div style={styles.statCard}>
          <span>Total Collected</span>
          <strong style={styles.collectedValue}>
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
    color: "#F8FAFC",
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
    color: "#64748B",
    margin: "0 0 8px",
  },

  title: {
    fontSize: "30px",
    fontWeight: "800",
    letterSpacing: "-1px",
    margin: 0,
    color: "#F8FAFC",
  },

  subtitle: {
    color: "#94A3B8",
    fontSize: "14px",
    marginTop: "8px",
  },

  refreshButton: {
    background: "#10B981",
    color: "#07130F",
    border: 0,
    borderRadius: "8px",
    padding: "11px 18px",
    fontWeight: "800",
    cursor: "pointer",
  },

  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "14px",
    marginBottom: "32px",
  },

  statCard: {
    background: "#141A18",
    border: "1px solid #252D29",
    borderRadius: "10px",
    padding: "19px",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    color: "#94A3B8",
    fontSize: "13px",
    fontWeight: "600",
  },

  statValue: {
    color: "#F8FAFC",
    fontSize: "25px",
    fontWeight: "800",
  },

  collectedValue: {
    color: "#34D399",
    fontSize: "23px",
    fontWeight: "800",
  },

  section: {
    marginBottom: "34px",
  },

  sectionHeading: {
    fontSize: "19px",
    fontWeight: "800",
    marginBottom: "16px",
    color: "#F8FAFC",
  },

  grid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(min(100%, 430px), 1fr))",
    gap: "18px",
  },

  card: {
    background: "#141A18",
    border: "1px solid #252D29",
    borderRadius: "10px",
    padding: "22px",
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
    color: "#64748B",
    marginBottom: "7px",
  },

  listingTitle: {
    fontSize: "20px",
    fontWeight: "800",
    letterSpacing: "-0.4px",
    margin: "0 0 8px",
    color: "#F8FAFC",
  },

  muted: {
    color: "#94A3B8",
    fontSize: "13px",
    margin: "5px 0",
  },

  customerName: {
    color: "#E2E8F0",
  },

  status: {
    borderRadius: "6px",
    padding: "7px 11px",
    fontSize: "11px",
    fontWeight: "800",
    whiteSpace: "nowrap",
  },

  booking: {
    background: "#0F1512",
    border: "1px solid #252D29",
    borderRadius: "8px",
    padding: "13px",
    marginTop: "17px",
    color: "#CBD5E1",
    fontSize: "13px",
  },

  payment: {
    borderTop: "1px solid #252D29",
    marginTop: "20px",
    paddingTop: "16px",
    color: "#E2E8F0",
  },

  sectionTitle: {
    fontSize: "13px",
    fontWeight: "800",
    margin: "8px 0 14px",
    color: "#E2E8F0",
  },

  summary: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "8px",
    fontSize: "13px",
  },

  summaryLabel: {
    display: "block",
    color: "#64748B",
    fontSize: "11px",
    marginBottom: "7px",
  },

  totalValue: {
    color: "#F8FAFC",
  },

  progressTrack: {
    height: "7px",
    background: "#252D29",
    borderRadius: "20px",
    overflow: "hidden",
    marginTop: "17px",
  },

  progressBar: {
    height: "100%",
    background: "#10B981",
    borderRadius: "20px",
  },

  progressLabel: {
    textAlign: "right",
    color: "#64748B",
    fontSize: "11px",
    margin: "7px 0 17px",
  },

  member: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    borderTop: "1px solid #252D29",
    padding: "13px 0",
    fontSize: "13px",
    color: "#E2E8F0",
  },

  memberName: {
    display: "block",
    fontWeight: "700",
    color: "#F8FAFC",
  },

  paymentMethod: {
    display: "block",
    color: "#64748B",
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
    borderTop: "1px solid #252D29",
    paddingTop: "17px",
    marginTop: "8px",
  },

  primaryButton: {
    flex: 1,
    background: "#10B981",
    color: "#07130F",
    border: 0,
    borderRadius: "7px",
    padding: "12px",
    fontWeight: "800",
    cursor: "pointer",
  },

  readyButton: {
    width: "100%",
    background: "#10B981",
    color: "#07130F",
    border: 0,
    borderRadius: "7px",
    padding: "13px",
    fontWeight: "800",
    cursor: "pointer",
  },

  completeButton: {
    width: "100%",
    background: "#252D29",
    color: "#F8FAFC",
    border: "1px solid #36413B",
    borderRadius: "7px",
    padding: "13px",
    fontWeight: "800",
    cursor: "pointer",
  },

  dangerButton: {
    background: "#301B1B",
    color: "#F87171",
    border: "1px solid #633030",
    borderRadius: "7px",
    padding: "12px 18px",
    fontWeight: "700",
    cursor: "pointer",
  },

  finished: {
    color: "#34D399",
    fontSize: "13px",
    fontWeight: "700",
  },

  rejected: {
    color: "#F87171",
    fontSize: "13px",
    fontWeight: "700",
  },

  empty: {
    background: "#141A18",
    border: "1px solid #252D29",
    borderRadius: "10px",
    padding: "32px",
    textAlign: "center",
    color: "#94A3B8",
  },

  error: {
    background: "#301B1B",
    border: "1px solid #633030",
    color: "#FCA5A5",
    padding: "14px",
    borderRadius: "8px",
    marginBottom: "18px",
    display: "flex",
    justifyContent: "space-between",
    gap: "12px",
    flexWrap: "wrap",
  },

  retryButton: {
    border: 0,
    background: "transparent",
    color: "#F87171",
    fontWeight: "800",
    cursor: "pointer",
  },
};
