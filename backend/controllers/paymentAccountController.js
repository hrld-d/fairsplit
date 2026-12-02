
const pool = require("../config/db");

exports.getPaymentAccounts = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, account_name, account_type, account_number, is_default
       FROM payment_accounts
       WHERE user_id = ?
       ORDER BY is_default DESC, id DESC`,
      [req.user.id]
    );

    res.json(rows);
  } catch (error) {
    console.error("Get payment accounts error:", error);
    res.status(500).json({
      message: "Unable to load payment accounts.",
    });
  }
};

exports.createPaymentAccount = async (req, res) => {
  const {
    accountName,
    accountType,
    accountNumber,
    isDefault,
  } = req.body;

  if (!accountName || !accountType || !accountNumber) {
    return res.status(400).json({
      message: "All payment account fields are required.",
    });
  }

  try {
    if (isDefault) {
      await pool.query(
        "UPDATE payment_accounts SET is_default = 0 WHERE user_id = ?",
        [req.user.id]
      );
    }

    const [result] = await pool.query(
      `INSERT INTO payment_accounts
       (user_id, account_name, account_type, account_number, is_default)
       VALUES (?, ?, ?, ?, ?)`,
      [
        req.user.id,
        accountName.trim(),
        accountType,
        accountNumber.trim(),
        isDefault ? 1 : 0,
      ]
    );

    res.status(201).json({
      message: "Payment account added.",
      id: result.insertId,
    });
  } catch (error) {
    console.error("Create payment account error:", error);
    res.status(500).json({
      message: "Unable to save payment account.",
    });
  }
};

exports.deletePaymentAccount = async (req, res) => {
  try {
    const [result] = await pool.query(
      "DELETE FROM payment_accounts WHERE id = ? AND user_id = ?",
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Payment account not found.",
      });
    }

    res.json({
      message: "Payment account deleted.",
    });
  } catch (error) {
    console.error("Delete payment account error:", error);
    res.status(500).json({
      message: "Unable to delete payment account.",
    });
  }
};
