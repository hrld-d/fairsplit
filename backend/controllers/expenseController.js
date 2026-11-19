const pool = require("../config/db");

function computeStatus(shares) {
  if (!shares || shares.length === 0) return "Pending";
  return shares.every((s) => Boolean(s.isPaid)) ? "Settled" : "Pending";
}

function normalizeShares(totalAmount, rawShares) {
  const amount = Number(totalAmount);
  if (!Array.isArray(rawShares) || rawShares.length === 0) {
    return { error: "At least one member share is required." };
  }

  const cleaned = rawShares.map((s) => ({
    memberName: String(s.memberName || "").trim(),
    amount: Number(s.amount),
    isPaid: Boolean(s.isPaid),
    paidAt: s.isPaid ? s.paidAt || new Date() : null,
  }));

  if (cleaned.some((s) => !s.memberName || Number.isNaN(s.amount) || s.amount <= 0)) {
    return { error: "Each member must have a name and a share amount greater than 0." };
  }

  const sumShares = cleaned.reduce((acc, s) => acc + s.amount, 0);
  if (Math.abs(sumShares - amount) > 0.01) {
    return { error: `Member shares (${sumShares.toFixed(2)}) must equal total amount (${amount.toFixed(2)}).` };
  }

  return { shares: cleaned };
}

// Helper to fetch a single expense along with its shares in the shape React expects
async function fetchExpenseById(conn, expenseId) {
  const [expRows] = await conn.query(
    "SELECT id, title, category, date, total_amount, status FROM expenses WHERE id = ?",
    [expenseId]
  );
  if (expRows.length === 0) return null;

  const [shareRows] = await conn.query(
    "SELECT id, member_name, amount, is_paid, paid_at FROM expense_shares WHERE expense_id = ? ORDER BY id ASC",
    [expenseId]
  );

  const exp = expRows[0];
  return {
    id: exp.id,
    title: exp.title,
    category: exp.category,
    date: exp.date,
    totalAmount: Number(exp.total_amount),
    status: exp.status,
    shares: shareRows.map((s) => ({
      id: s.id,
      memberName: s.member_name,
      amount: Number(s.amount),
      isPaid: Boolean(s.is_paid),
      paidAt: s.paid_at,
    })),
  };
}

// GET /api/expenses
exports.getExpenses = async (req, res) => {
  try {
    const { search = "", category = "All", status = "All" } = req.query;
    const conditions = [];
    const params = [];

    if (String(search).trim()) {
      conditions.push("title LIKE ?");
      params.push(`%${String(search).trim()}%`);
    }
    if (category !== "All") {
      conditions.push("category = ?");
      params.push(category);
    }
    if (status !== "All") {
      conditions.push("status = ?");
      params.push(status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const [expRows] = await pool.query(
      `SELECT id, title, category, date, total_amount, status FROM expenses ${whereClause} ORDER BY date DESC, id DESC`,
      params
    );

    if (expRows.length === 0) {
      return res.json([]);
    }

    const expenseIds = expRows.map((e) => e.id);
    const [shareRows] = await pool.query(
      `SELECT id, expense_id, member_name, amount, is_paid, paid_at FROM expense_shares WHERE expense_id IN (?) ORDER BY id ASC`,
      [expenseIds]
    );

    const sharesByExpense = new Map();
    for (const s of shareRows) {
      if (!sharesByExpense.has(s.expense_id)) {
        sharesByExpense.set(s.expense_id, []);
      }
      sharesByExpense.get(s.expense_id).push({
        id: s.id,
        memberName: s.member_name,
        amount: Number(s.amount),
        isPaid: Boolean(s.is_paid),
        paidAt: s.paid_at,
      });
    }

    const result = expRows.map((exp) => ({
      id: exp.id,
      title: exp.title,
      category: exp.category,
      date: exp.date,
      totalAmount: Number(exp.total_amount),
      status: exp.status,
      shares: sharesByExpense.get(exp.id) || [],
    }));

    res.json(result);
  } catch (err) {
    console.error("getExpenses error:", err);
    res.status(500).json({ message: "Database error while loading expenses." });
  }
};

// POST /api/expenses
exports.createExpense = async (req, res) => {
  const { title, category, date, totalAmount, shares } = req.body;
  const cleanTitle = String(title || "").trim();
  const amount = Number(totalAmount);

  if (!cleanTitle || !category || !date || Number.isNaN(amount) || amount <= 0) {
    return res.status(400).json({ message: "Valid title, category, date, and total amount are required." });
  }

  const normalized = normalizeShares(amount, shares);
  if (normalized.error) {
    return res.status(400).json({ message: normalized.error });
  }

  const status = computeStatus(normalized.shares);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [expResult] = await conn.query(
      "INSERT INTO expenses (title, category, date, total_amount, status) VALUES (?, ?, ?, ?, ?)",
      [cleanTitle, category, date, amount, status]
    );
    const expenseId = expResult.insertId;

    const shareValues = normalized.shares.map((s) => [
      expenseId,
      s.memberName,
      s.amount,
      s.isPaid ? 1 : 0,
      s.isPaid ? new Date() : null,
    ]);

    await conn.query(
      "INSERT INTO expense_shares (expense_id, member_name, amount, is_paid, paid_at) VALUES ?",
      [shareValues]
    );

    await conn.commit();
    const created = await fetchExpenseById(conn, expenseId);
    res.status(201).json(created);
  } catch (err) {
    await conn.rollback();
    console.error("createExpense error:", err);
    res.status(500).json({ message: "Database error while creating expense." });
  } finally {
    conn.release();
  }
};

// PUT /api/expenses/:id
exports.updateExpense = async (req, res) => {
  const id = Number(req.params.id);
  const { title, category, date, totalAmount, shares } = req.body;
  const cleanTitle = String(title || "").trim();
  const amount = Number(totalAmount);

  if (!cleanTitle || !category || !date || Number.isNaN(amount) || amount <= 0) {
    return res.status(400).json({ message: "Valid title, category, date, and total amount are required." });
  }

  const normalized = normalizeShares(amount, shares);
  if (normalized.error) {
    return res.status(400).json({ message: normalized.error });
  }

  const status = computeStatus(normalized.shares);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [updateResult] = await conn.query(
      "UPDATE expenses SET title = ?, category = ?, date = ?, total_amount = ?, status = ? WHERE id = ?",
      [cleanTitle, category, date, amount, status, id]
    );

    if (updateResult.affectedRows === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Expense not found." });
    }

    await conn.query("DELETE FROM expense_shares WHERE expense_id = ?", [id]);

    const shareValues = normalized.shares.map((s) => [
      id,
      s.memberName,
      s.amount,
      s.isPaid ? 1 : 0,
      s.isPaid ? new Date() : null,
    ]);

    await conn.query(
      "INSERT INTO expense_shares (expense_id, member_name, amount, is_paid, paid_at) VALUES ?",
      [shareValues]
    );

    await conn.commit();
    const updated = await fetchExpenseById(conn, id);
    res.json(updated);
  } catch (err) {
    await conn.rollback();
    console.error("updateExpense error:", err);
    res.status(500).json({ message: "Database error while updating expense." });
  } finally {
    conn.release();
  }
};

// PATCH /api/expenses/:id/shares/:shareId
exports.toggleSharePaid = async (req, res) => {
  const expenseId = Number(req.params.id);
  const shareId = Number(req.params.shareId);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      "SELECT is_paid FROM expense_shares WHERE id = ? AND expense_id = ?",
      [shareId, expenseId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Member share not found." });
    }

    const nextPaid = !Boolean(rows[0].is_paid);
    await conn.query(
      "UPDATE expense_shares SET is_paid = ?, paid_at = ? WHERE id = ?",
      [nextPaid ? 1 : 0, nextPaid ? new Date() : null, shareId]
    );

    const [allShares] = await conn.query(
      "SELECT is_paid FROM expense_shares WHERE expense_id = ?",
      [expenseId]
    );
    const nextStatus = allShares.every((s) => Boolean(s.is_paid)) ? "Settled" : "Pending";

    await conn.query("UPDATE expenses SET status = ? WHERE id = ?", [nextStatus, expenseId]);

    await conn.commit();
    const updated = await fetchExpenseById(conn, expenseId);
    res.json(updated);
  } catch (err) {
    await conn.rollback();
    console.error("toggleSharePaid error:", err);
    res.status(500).json({ message: "Database error while toggling share status." });
  } finally {
    conn.release();
  }
};

// DELETE /api/expenses/:id
exports.deleteExpense = async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [result] = await pool.query("DELETE FROM expenses WHERE id = ?", [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Expense not found." });
    }
    res.json({ message: "Expense deleted.", id });
  } catch (err) {
    console.error("deleteExpense error:", err);
    res.status(500).json({ message: "Database error while deleting expense." });
  }
};