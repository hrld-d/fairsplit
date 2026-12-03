
const pool = require("../config/db");

exports.getBusinessOrders = async (req, res) => {
  try {
    const [orders] = await pool.query(
      `SELECT
        mo.id AS order_id,
        mo.expense_id,
        mo.listing_id,
        mo.order_type,
        mo.status AS order_status,
        mo.rental_start_date,
        mo.rental_end_date,
        mo.reservation_date,
        mo.reservation_time,
        mo.guest_count,
        mo.customer_notes,
        mo.created_at,
        l.title AS listing_title,
        l.listing_type,
        e.title AS expense_title,
        e.total_amount,
        e.date AS expense_date,
        u.username AS created_by_username
      FROM marketplace_orders mo
      JOIN listings l ON l.id = mo.listing_id
      JOIN expenses e ON e.id = mo.expense_id
      JOIN users u ON u.id = e.user_id
      WHERE l.created_by = ?
      ORDER BY mo.created_at DESC`,
      [req.user.id]
    );

    if (!orders.length) {
      return res.json([]);
    }

    const expenseIds = orders.map((order) => order.expense_id);
    const placeholders = expenseIds.map(() => "?").join(",");

    const [shares] = await pool.query(
      `SELECT
        id,
        expense_id,
        member_name,
        amount,
        is_paid,
        payment_method,
        paid_at
      FROM expense_shares
      WHERE expense_id IN (${placeholders})
      ORDER BY id`,
      expenseIds
    );

    const sharesByExpense = {};

    shares.forEach((share) => {
      if (!sharesByExpense[share.expense_id]) {
        sharesByExpense[share.expense_id] = [];
      }

      sharesByExpense[share.expense_id].push({
        id: share.id,
        memberName: share.member_name,
        amount: Number(share.amount),
        isPaid: Number(share.is_paid) === 1,
        paymentMethod: share.payment_method,
        paidAt: share.paid_at,
      });
    });

    const result = orders.map((order) => {
      const members = sharesByExpense[order.expense_id] || [];
      const totalPaid = members.reduce(
        (sum, member) => sum + (member.isPaid ? member.amount : 0),
        0
      );

      return {
        ...order,
        total_amount: Number(order.total_amount),
        members,
        totalPaid,
        remainingBalance: Math.max(
          0,
          Number(order.total_amount) - totalPaid
        ),
      };
    });

    res.json(result);
  } catch (err) {
    console.error("Get business orders error:", err);
    res.status(500).json({
      message: "Could not load business orders.",
    });
  }
};

exports.updateBusinessOrderStatus = async (req, res) => {
  const { status } = req.body;
  const { id } = req.params;

  const allowedTransitions = {
    awaiting_approval: ["processing", "rejected"],
    awaiting_payment: [],
    processing: ["confirmed", "completed"],
    confirmed: ["completed"],
    completed: [],
    rejected: [],
    cancelled: [],
  };

  const messages = {
    processing: "Your order has been approved and is being processed.",
    confirmed: "Your order is ready.",
    completed: "Your order has been marked as completed.",
    rejected: "Your order has been rejected by the business owner.",
  };

  let conn;

  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [orders] = await conn.query(
      `SELECT
        mo.id,
        mo.expense_id,
        mo.status,
        e.user_id,
        e.title,
        l.listing_type,
        l.created_by
      FROM marketplace_orders mo
      JOIN listings l ON l.id = mo.listing_id
      JOIN expenses e ON e.id = mo.expense_id
      WHERE mo.id = ?
      AND l.created_by = ?
      FOR UPDATE`,
      [id, req.user.id]
    );

    if (!orders.length) {
      await conn.rollback();
      return res.status(404).json({
        message: "Order not found.",
      });
    }

    const order = orders[0];
    const allowed = allowedTransitions[order.status] || [];

    if (!allowed.includes(status)) {
      await conn.rollback();
      return res.status(400).json({
        message: `Cannot change order from ${order.status} to ${status}.`,
      });
    }

    await conn.query(
      `UPDATE marketplace_orders
       SET status = ?
       WHERE id = ?`,
      [status, id]
    );

    if (status === "processing") {
      const [existingPayouts] = await conn.query(
        `SELECT id
         FROM payouts
         WHERE expense_id = ?
         AND payout_type = 'business'
         FOR UPDATE`,
        [order.expense_id]
      );

      if (!existingPayouts.length) {
        await conn.query(
          `INSERT INTO payouts
           (expense_id, recipient_user_id, amount, payout_type, status)
           VALUES (?, ?, ?, 'business', 'processing')`,
          [order.expense_id, order.created_by, 0]
        );
      } else {
        await conn.query(
          `UPDATE payouts
           SET status = 'processing'
           WHERE expense_id = ?
           AND payout_type = 'business'
           AND status = 'pending'`,
          [order.expense_id]
        );
      }
    }

    if (status === "completed") {
      await conn.query(
        `UPDATE payouts
         SET status = 'completed',
             completed_at = NOW()
         WHERE expense_id = ?
         AND payout_type = 'business'
         AND status IN ('pending', 'processing')`,
        [order.expense_id]
      );
    }

    if (status === "rejected") {
      await conn.query(
        `UPDATE payouts
         SET status = 'failed'
         WHERE expense_id = ?
         AND payout_type = 'business'
         AND status IN ('pending', 'processing')`,
        [order.expense_id]
      );
    }

    await conn.query(
      `INSERT INTO notifications
       (user_id, request_id, type, message)
       VALUES (?, NULL, ?, ?)`,
      [
        order.user_id,
        "marketplace_order_updated",
        `${order.title}: ${messages[status]}`,
      ]
    );

    await conn.commit();

    res.json({
      message: messages[status],
      status,
    });
  } catch (err) {
    if (conn) await conn.rollback();

    console.error("Update business order error:", err);
    res.status(500).json({
      message: "Could not update business order.",
    });
  } finally {
    if (conn) conn.release();
  }
};
