
const pool = require("../config/db");
const { randomUUID } = require("crypto");

exports.createTestCheckout = async (req, res) => {
  if (process.env.NODE_ENV === "production") {
    return res.status(403).json({
      message: "Test checkout is disabled in production.",
    });
  }

  const userId = req.user.id;
  const { expenseId, shareId } = req.body;

  if (!expenseId || !shareId) {
    return res.status(400).json({
      message: "Expense ID and share ID are required.",
    });
  }

  let conn;

  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [shares] = await conn.query(
      `SELECT es.*, e.status AS expense_status
       FROM expense_shares es
       INNER JOIN expenses e ON e.id = es.expense_id
       WHERE es.id = ? AND es.expense_id = ?
       FOR UPDATE`,
      [shareId, expenseId]
    );

    if (shares.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: "Payment share not found.",
      });
    }

    const share = shares[0];

    if (Number(share.member_user_id) !== Number(userId)) {
      await conn.rollback();
      return res.status(403).json({
        message: "You can only pay your own share.",
      });
    }

    if (share.is_paid) {
      await conn.rollback();
      return res.status(400).json({
        message: "This share has already been paid.",
      });
    }

    const [existing] = await conn.query(
      `SELECT id, provider_reference
       FROM payments
       WHERE share_id = ? AND payer_user_id = ?
       AND status = 'pending'
       LIMIT 1`,
      [shareId, userId]
    );

    if (existing.length > 0) {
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

    return res.status(500).json({
      message: "Unable to create test checkout.",
    });
  } finally {
    if (conn) conn.release();
  }
};

exports.completeTestCheckout = async (req, res) => {
  if (process.env.NODE_ENV === "production") {
    return res.status(403).json({
      message: "Test checkout is disabled in production.",
    });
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

    if (payments.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: "Payment not found.",
      });
    }

    const payment = payments[0];

    if (payment.payment_provider !== "test") {
      await conn.rollback();
      return res.status(403).json({
        message: "Invalid test payment.",
      });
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
      return res.status(400).json({
        message: "This payment cannot be completed.",
      });
    }

    const [shares] = await conn.query(
      `SELECT *
       FROM expense_shares
       WHERE id = ? AND expense_id = ?
       FOR UPDATE`,
      [payment.share_id, payment.expense_id]
    );

    if (shares.length === 0 || shares[0].is_paid) {
      await conn.rollback();
      return res.status(400).json({
        message: "This share is no longer payable.",
      });
    }

    await conn.query(
      `UPDATE payments
       SET status = 'succeeded', paid_at = NOW()
       WHERE id = ?`,
      [paymentId]
    );

    await conn.query(
      `UPDATE expense_shares
       SET is_paid = 1,
           payment_method = 'Test Checkout',
           paid_at = NOW()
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
        `UPDATE expenses
         SET status = 'Settled'
         WHERE id = ?`,
        [payment.expense_id]
      );
    }

    await conn.commit();

    return res.json({
      message: "Test payment completed successfully.",
      status: "succeeded",
    });
  } catch (error) {
    if (conn) await conn.rollback();

    console.error("Complete test checkout error:", error);

    return res.status(500).json({
      message: "Unable to complete test checkout.",
    });
  } finally {
    if (conn) conn.release();
  }
};
