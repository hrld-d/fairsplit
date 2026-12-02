
const pool = require("../config/db");
const { randomUUID } = require("crypto");

function isProduction() {
  return process.env.NODE_ENV === "production";
}

function errorResponse(res, status, message) {
  return res.status(status).json({ message });
}

exports.createTestCheckout = async (req, res) => {
  if (isProduction()) {
    return errorResponse(res, 403, "Test checkout is disabled in production.");
  }

  const { expenseId, shareId } = req.body;
  const userId = req.user.id;

  if (!expenseId || !shareId) {
    return errorResponse(res, 400, "Expense ID and share ID are required.");
  }

  let conn;

  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [shares] = await conn.query(
      `SELECT es.*, e.status AS expense_status
       FROM expense_shares es
       JOIN expenses e ON e.id = es.expense_id
       WHERE es.id = ? AND es.expense_id = ?
       FOR UPDATE`,
      [shareId, expenseId]
    );

    if (!shares.length) {
      await conn.rollback();
      return errorResponse(res, 404, "Payment share not found.");
    }

    const share = shares[0];

    if (Number(share.member_user_id) !== Number(userId)) {
      await conn.rollback();
      return errorResponse(res, 403, "You can only pay your own share.");
    }

    if (share.is_paid) {
      await conn.rollback();
      return errorResponse(res, 400, "This share has already been paid.");
    }

    const [existing] = await conn.query(
      `SELECT id, provider_reference
       FROM payments
       WHERE share_id = ? AND payer_user_id = ?
       AND status = 'pending'
       LIMIT 1`,
      [shareId, userId]
    );

    if (existing.length) {
      await conn.commit();
      return res.json({
        message: "Pending test checkout already exists.",
        paymentId: existing[0].id,
        reference: existing[0].provider_reference,
      });
    }

    const reference = `TEST-${randomUUID()}`;

    const [result] = await conn.query(
      `INSERT INTO payments
       (expense_id, share_id, payer_user_id, amount,
        payment_provider, provider_reference, status)
       VALUES (?, ?, ?, ?, 'test', ?, 'pending')`,
      [expenseId, shareId, userId, share.amount, reference]
    );

    await conn.commit();

    return res.status(201).json({
      message: "Test checkout created.",
      paymentId: result.insertId,
      reference,
      amount: Number(share.amount),
      status: "pending",
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error("Create test checkout error:", error);
    return errorResponse(res, 500, "Unable to create test checkout.");
  } finally {
    if (conn) conn.release();
  }
};

exports.completeTestCheckout = async (req, res) => {
  if (isProduction()) {
    return errorResponse(res, 403, "Test checkout is disabled in production.");
  }

  const userId = req.user.id;
  const { paymentId } = req.params;
  let conn;

  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [payments] = await conn.query(
      `SELECT *
       FROM payments
       WHERE id = ? AND payer_user_id = ?
       FOR UPDATE`,
      [paymentId, userId]
    );

    if (!payments.length) {
      await conn.rollback();
      return errorResponse(res, 404, "Payment not found.");
    }

    const payment = payments[0];

    if (payment.payment_provider !== "test") {
      await conn.rollback();
      return errorResponse(res, 403, "Invalid test payment.");
    }

    if (payment.status === "succeeded") {
      await conn.commit();
      return res.json({
        message: "Payment was already completed.",
        status: "succeeded",
      });
    }

    if (payment.status !== "pending") {
      await conn.rollback();
      return errorResponse(res, 400, "This payment cannot be completed.");
    }

    const [expenses] = await conn.query(
      `SELECT id, title, listing_id
       FROM expenses
       WHERE id = ?
       FOR UPDATE`,
      [payment.expense_id]
    );

    if (!expenses.length) {
      await conn.rollback();
      return errorResponse(res, 404, "Expense not found.");
    }

    const expense = expenses[0];

    const [shares] = await conn.query(
      `SELECT *
       FROM expense_shares
       WHERE id = ? AND expense_id = ?
       FOR UPDATE`,
      [payment.share_id, payment.expense_id]
    );

    const share = shares[0];

    if (
      !share ||
      share.is_paid ||
      Number(share.member_user_id) !== Number(userId) ||
      Number(share.amount) !== Number(payment.amount)
    ) {
      await conn.rollback();
      return errorResponse(res, 400, "This share is no longer payable.");
    }

    await conn.query(
      `UPDATE payments
       SET status = 'succeeded', paid_at = NOW()
       WHERE id = ?`,
      [paymentId]
    );

    await conn.query(
      `UPDATE expense_shares
       SET is_paid = 1, payment_method = 'Test Checkout', paid_at = NOW()
       WHERE id = ?`,
      [payment.share_id]
    );

    const [remaining] = await conn.query(
      `SELECT COUNT(*) AS unpaid
       FROM expense_shares
       WHERE expense_id = ? AND is_paid = 0`,
      [payment.expense_id]
    );

    
if (Number(remaining[0].unpaid) === 0) {
  await conn.query(
    "UPDATE expenses SET status = 'Settled' WHERE id = ?",
    [payment.expense_id]
  );

  if (expense.listing_id) {
    const [orders] = await conn.query(
      `UPDATE marketplace_orders
       SET status = 'awaiting_approval'
       WHERE expense_id = ? AND status = 'awaiting_payment'`,
      [payment.expense_id]
    );

    const [listings] = await conn.query(
      "SELECT created_by, title FROM listings WHERE id = ?",
      [expense.listing_id]
    );

    if (listings.length) {
      await conn.query(
        `INSERT INTO notifications
         (user_id, request_id, type, message)
         VALUES (?, NULL, ?, ?)`,
        [
          listings[0].created_by,
          "marketplace_order_funded",
          `The ambagan "${expense.title}" for your Marketplace listing "${listings[0].title}" is fully funded and waiting for your approval.`,
        ]
      );
    }
  }
}


    await conn.commit();

    return res.json({
      message: "Test payment completed successfully.",
      status: "succeeded",
    });
  } catch (error) {
    if (conn) await conn.rollback();
    console.error("Complete test checkout error:", error);
    return errorResponse(res, 500, "Unable to complete test checkout.");
  } finally {
    if (conn) conn.release();
  }
};
