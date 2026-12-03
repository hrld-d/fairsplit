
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

        CASE
          WHEN mo.id IS NOT NULL THEN mo.status
          WHEN e.listing_id IS NOT NULL THEN 'not_created'
          ELSE NULL
        END AS orderStatus,

        COALESCE(s.total_shares, 0) AS totalShares,
        COALESCE(s.paid_shares, 0) AS paidShares,
        COALESCE(p.total_paid, 0) AS totalPaid,

        CASE
          WHEN COALESCE(po.completed_count, 0) > 0
            THEN 'Completed'

          WHEN COALESCE(po.processing_count, 0) > 0
            THEN 'Processing'

          WHEN COALESCE(po.pending_count, 0) > 0
            THEN 'Pending'

          WHEN COALESCE(po.failed_count, 0) > 0
            THEN 'Failed'

          WHEN COALESCE(po.refunded_count, 0) > 0
            THEN 'Refunded'

          WHEN (
            COALESCE(s.total_shares, 0) > 0
            AND s.paid_shares = s.total_shares
          ) OR COALESCE(p.total_paid, 0) >= e.total_amount
            THEN 'Ready for Payout'

          ELSE 'Not yet processed'
        END AS payoutStatus

      FROM expenses e

      LEFT JOIN listings l
        ON l.id = e.listing_id

      LEFT JOIN marketplace_orders mo
        ON mo.expense_id = e.id

      LEFT JOIN (
        SELECT
          expense_id,
          COUNT(*) AS total_shares,
          SUM(CASE WHEN is_paid = 1 THEN 1 ELSE 0 END) AS paid_shares
        FROM expense_shares
        GROUP BY expense_id
      ) s
        ON s.expense_id = e.id

      LEFT JOIN (
        SELECT
          expense_id,
          SUM(amount) AS total_paid
        FROM payments
        WHERE status = 'succeeded'
        GROUP BY expense_id
      ) p
        ON p.expense_id = e.id

      LEFT JOIN (
        SELECT
          expense_id,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_count,
          SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) AS processing_count,
          SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
          SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_count,
          SUM(CASE WHEN status = 'refunded' THEN 1 ELSE 0 END) AS refunded_count
        FROM payouts
        WHERE payout_type = 'business'
        GROUP BY expense_id
      ) po
        ON po.expense_id = e.id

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
