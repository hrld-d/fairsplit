const pool = require("../config/db");

async function getCompletedPayments(req, res) {
  try {
    const userId = req.user.id;
    const role = req.user.role;

    const [payments] = await pool.query(
      `SELECT
        e.id,
        e.title,
        e.category,
        e.date,
        e.total_amount AS totalAmount,
        e.status,
        e.user_id AS ownerId,
        l.title AS listingTitle,
        mo.order_type AS orderType,
        COALESCE(s.total_shares, 0) AS totalShares,
        COALESCE(s.paid_shares, 0) AS paidShares,
        COALESCE(p.total_paid, 0) AS totalPaid,
        CASE
          WHEN po.completed_count > 0 THEN 'Completed'
          WHEN po.payout_count > 0 THEN 'Processing'
          ELSE 'Not yet processed'
        END AS payoutStatus
      FROM expenses e
      LEFT JOIN listings l ON l.id = e.listing_id
      LEFT JOIN marketplace_orders mo ON mo.expense_id = e.id
      LEFT JOIN (
        SELECT
          expense_id,
          COUNT(*) AS total_shares,
          SUM(CASE WHEN is_paid = 1 THEN 1 ELSE 0 END) AS paid_shares
        FROM expense_shares
        GROUP BY expense_id
      ) s ON s.expense_id = e.id
      LEFT JOIN (
        SELECT
          expense_id,
          SUM(amount) AS total_paid
        FROM payments
        WHERE status = 'succeeded'
        GROUP BY expense_id
      ) p ON p.expense_id = e.id
      LEFT JOIN (
        SELECT
          expense_id,
          COUNT(*) AS payout_count,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_count
        FROM payouts
        GROUP BY expense_id
      ) po ON po.expense_id = e.id
      WHERE e.status = 'Settled'
        AND (
          e.user_id = ?
          OR EXISTS (
            SELECT 1
            FROM expense_shares es
            WHERE es.expense_id = e.id
              AND es.member_user_id = ?
          )
          OR (? = 'business_owner' AND l.created_by = ?)
        )
      ORDER BY e.created_at DESC`,
      [userId, userId, role, userId]
    );

    res.json({ payments });
  } catch (error) {
    console.error("Get completed payments error:", error);
    res.status(500).json({
      message: "Failed to load completed payments.",
    });
  }
}

module.exports = {
  getCompletedPayments,
};