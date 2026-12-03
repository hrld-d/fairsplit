const pool = require("../config/db");

function computeStatus(shares) {
  if (!shares || shares.length === 0) return "Pending";
  return shares.every((s) => Boolean(s.isPaid)) ? "Settled" : "Pending";
}

function money(n) {
  return `₱${Number(n).toFixed(2)}`;
}

async function notify(db, userId, type, message) {
  if (!userId) return;

  await db.query(
    "INSERT INTO notifications (user_id, request_id, type, message) VALUES (?, NULL, ?, ?)",
    [userId, type, message]
  );
}

function normalizeShares(totalAmount, rawShares, ownerId) {
  const amount = Number(totalAmount);

  if (!Array.isArray(rawShares) || rawShares.length === 0) {
    return { error: "At least one member share is required." };
  }

  const cleaned = rawShares.map((s) => {
    const linkedId = Number(s.memberUserId);

    return {
      memberName: String(s.memberName || "").trim(),
      memberUserId:
        Number.isInteger(linkedId) && linkedId > 0 ? linkedId : null,
      amount: Number(s.amount),
      isPaid: false,
      paymentMethod: null,
      paidAt: null,
    };
  });

  if (
    cleaned.some(
      (s) => !s.memberName || !Number.isFinite(s.amount) || s.amount <= 0
    )
  ) {
    return {
      error: "Each member must have a name and a share amount greater than 0.",
    };
  }

  if (
    cleaned.some(
      (s) => !s.memberUserId || Number(s.memberUserId) <= 0
    )
  ) {
    return {
      error: "Every member in a shared bill must be a linked friend account.",
    };
  }

  const ownerShares = cleaned.filter(
    (s) => Number(s.memberUserId) === Number(ownerId)
  );

  if (ownerShares.length !== 1) {
    return {
      error: "The creator must be included exactly once in the ambagan.",
    };
  }

  const linkedIds = cleaned
    .map((s) => s.memberUserId)
    .filter((id) => id !== null);

  if (new Set(linkedIds).size !== linkedIds.length) {
    return {
      error: "A user cannot be added more than once to the same ambagan.",
    };
  }

  const sumShares = cleaned.reduce((acc, s) => acc + s.amount, 0);

  if (Math.abs(sumShares - amount) > 0.01) {
    return {
      error: `Member shares (${sumShares.toFixed(2)}) must equal total amount (${amount.toFixed(2)}).`,
    };
  }

  return { shares: cleaned };
}

async function validateListing(conn, rawListingId) {
  if (
    rawListingId === undefined ||
    rawListingId === null ||
    rawListingId === ""
  ) {
    return { listingId: null };
  }

  const listingId = Number(rawListingId);

  if (!Number.isInteger(listingId) || listingId <= 0) {
    return { error: "Invalid marketplace listing." };
  }

  const [rows] = await conn.query(
    `SELECT id, listing_type
     FROM listings
     WHERE id = ? AND status = 'approved'
     LIMIT 1`,
    [listingId]
  );

  if (rows.length === 0) {
    return { error: "This marketplace listing is unavailable." };
  }

  return {
    listingId,
    listingType: rows[0].listing_type,
  };
}

async function linkedUsersAreFriends(conn, ownerId, shares) {
  const ids = [
    ...new Set(
      shares
        .map((s) => s.memberUserId)
        .filter((id) => id && Number(id) !== Number(ownerId))
    ),
  ];

  if (ids.length === 0) return true;

  const [rows] = await conn.query(
    `SELECT DISTINCT friend_user_id
     FROM friends
     WHERE user_id = ?
     AND friend_user_id IN (?)`,
    [ownerId, ids]
  );

  return rows.length === ids.length;
}

function insertShares(conn, expenseId, shares) {
  if (!shares.length) return Promise.resolve();

  const values = shares.map((s) => [
    expenseId,
    s.memberName,
    s.memberUserId,
    s.amount,
    0,
    null,
    null,
  ]);

  return conn.query(
    `INSERT INTO expense_shares
     (expense_id, member_name, member_user_id, amount, is_paid, payment_method, paid_at)
     VALUES ?`,
    [values]
  );
}

async function loadExpenses(db, whereClause, params, viewerId) {
  const [expRows] = await db.query(
    `SELECT
       e.id,
       e.user_id,
       u.username AS owner_username,
       e.title,
       e.category,
       e.date,
       e.total_amount,
       e.status,
       l.id AS listing_id,
       l.title AS listing_title,
       l.description AS listing_description,
       l.listing_type,
       l.price AS listing_price,
       l.location AS listing_location,
       l.image_url AS listing_image_url,
       l.external_url AS listing_external_url,
       mo.id AS marketplace_order_id,
       mo.order_type,
       mo.status AS order_status,
       mo.rental_start_date,
       mo.rental_end_date,
       mo.reservation_date,
       mo.reservation_time,
       mo.guest_count
     FROM expenses e
     JOIN users u ON u.id = e.user_id
     LEFT JOIN listings l ON l.id = e.listing_id
     LEFT JOIN marketplace_orders mo ON mo.expense_id = e.id
     ${whereClause}
     ORDER BY e.date DESC, e.id DESC`,
    params
  );

  if (expRows.length === 0) return [];

  const expenseIds = expRows.map((e) => e.id);

  const [shareRows] = await db.query(
    `SELECT
       id,
       expense_id,
       member_name,
       member_user_id,
       amount,
       is_paid,
       payment_method,
       paid_at
     FROM expense_shares
     WHERE expense_id IN (?)
     ORDER BY id ASC`,
    [expenseIds]
  );

  const [invitationRows] = await db.query(
    `SELECT
       id,
       expense_id,
       invited_user_id,
       member_name,
       amount,
       status,
       responded_at
     FROM expense_invitations
     WHERE expense_id IN (?)
     ORDER BY id ASC`,
    [expenseIds]
  );

  const byExpense = new Map();
  const invitationsByExpense = new Map();

  for (const s of shareRows) {
    if (!byExpense.has(s.expense_id)) {
      byExpense.set(s.expense_id, []);
    }

    byExpense.get(s.expense_id).push({
      id: s.id,
      memberName: s.member_name,
      memberUserId: s.member_user_id || null,
      amount: Number(s.amount),
      isPaid: Boolean(s.is_paid),
      paymentMethod: s.payment_method || null,
      paidAt: s.paid_at,
    });
  }

  for (const invitation of invitationRows) {
    if (!invitationsByExpense.has(invitation.expense_id)) {
      invitationsByExpense.set(invitation.expense_id, []);
    }

    invitationsByExpense.get(invitation.expense_id).push({
      id: invitation.id,
      invitedUserId: invitation.invited_user_id,
      memberName: invitation.member_name,
      amount: Number(invitation.amount),
      status: invitation.status,
      respondedAt: invitation.responded_at,
    });
  }

  return expRows.map((exp) => ({
    id: exp.id,
    title: exp.title,
    category: exp.category,
    date: exp.date,
    totalAmount: Number(exp.total_amount),
    status: exp.status,
    ownerId: exp.user_id,
    ownerUsername: exp.owner_username,
    isOwner: Number(exp.user_id) === Number(viewerId),

    listing: exp.listing_id
      ? {
          id: exp.listing_id,
          title: exp.listing_title,
          description: exp.listing_description,
          listingType: exp.listing_type,
          price: Number(exp.listing_price),
          location: exp.listing_location,
          imageUrl: exp.listing_image_url,
          externalUrl: exp.listing_external_url,
        }
      : null,

    marketplaceOrder: exp.marketplace_order_id
      ? {
          id: exp.marketplace_order_id,
          orderType: exp.order_type,
          status: exp.order_status,
          rentalStartDate: exp.rental_start_date,
          rentalEndDate: exp.rental_end_date,
          reservationDate: exp.reservation_date,
          reservationTime: exp.reservation_time,
          guestCount: exp.guest_count,
        }
      : null,

    shares: byExpense.get(exp.id) || [],
    invitations: invitationsByExpense.get(exp.id) || [],
  }));
}

async function fetchExpenseById(db, expenseId, userId) {
  const list = await loadExpenses(
    db,
    "WHERE e.id = ? AND (e.user_id = ? OR EXISTS (SELECT 1 FROM expense_shares x WHERE x.expense_id = e.id AND x.member_user_id = ?))",
    [expenseId, userId, userId],
    userId
  );

  return list[0] || null;
}

async function hasPaymentHistory(conn, expenseId) {
  const [paymentRows] = await conn.query(
    "SELECT id FROM payments WHERE expense_id = ? LIMIT 1",
    [expenseId]
  );

  const [payoutRows] = await conn.query(
    "SELECT id FROM payouts WHERE expense_id = ? LIMIT 1",
    [expenseId]
  );

  const [paidShareRows] = await conn.query(
    "SELECT id FROM expense_shares WHERE expense_id = ? AND is_paid = 1 LIMIT 1",
    [expenseId]
  );

  return (
    paymentRows.length > 0 ||
    payoutRows.length > 0 ||
    paidShareRows.length > 0
  );
}

exports.getExpenses = async (req, res) => {
  try {
    const { search = "", category = "All", status = "All" } = req.query;

    const conditions = [
      `(e.user_id = ? OR EXISTS (
         SELECT 1
         FROM expense_shares x
         WHERE x.expense_id = e.id
         AND x.member_user_id = ?
       ))`,
    ];

    const params = [req.user.id, req.user.id];

    if (String(search).trim()) {
      conditions.push("LOWER(e.title) LIKE ?");
      params.push(`%${String(search).trim().toLowerCase()}%`);
    }

    if (category && category !== "All") {
      conditions.push("LOWER(TRIM(e.category)) = LOWER(TRIM(?))");
      params.push(category);
    }

    if (status && status !== "All") {
      conditions.push("LOWER(TRIM(e.status)) = LOWER(TRIM(?))");
      params.push(status);
    }

    const list = await loadExpenses(
      pool,
      `WHERE ${conditions.join(" AND ")}`,
      params,
      req.user.id
    );

    res.json(list);
  } catch (err) {
    console.error("getExpenses error:", err);
    res.status(500).json({
      message: "Database error while loading expenses.",
    });
  }
};

exports.createExpense = async (req, res) => {
  const {
    title,
    category,
    date,
    totalAmount,
    shares,
    listingId,
    rentalStartDate,
    rentalEndDate,
  } = req.body;

  const cleanTitle = String(title || "").trim();
  const amount = Number(totalAmount);

  if (
    !cleanTitle ||
    !category ||
    !date ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return res.status(400).json({
      message: "Valid title, category, date, and total amount are required.",
    });
  }

  const normalized = normalizeShares(amount, shares, req.user.id);

  if (normalized.error) {
    return res.status(400).json({ message: normalized.error });
  }

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const listing = await validateListing(conn, listingId);

    if (listing.error) {
      await conn.rollback();
      return res.status(400).json({ message: listing.error });
    }

    const isRental = listing.listingType === "rental";

    if (isRental) {
      if (!rentalStartDate || !rentalEndDate) {
        await conn.rollback();
        return res.status(400).json({
          message: "Please select rental start and end dates.",
        });
      }

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(rentalStartDate) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(rentalEndDate) ||
        rentalEndDate < rentalStartDate
      ) {
        await conn.rollback();
        return res.status(400).json({
          message: "Please provide valid rental dates.",
        });
      }
    }

    if (!(await linkedUsersAreFriends(conn, req.user.id, normalized.shares))) {
      await conn.rollback();
      return res.status(400).json({
        message: "You can only share a bill with users who are your friends.",
      });
    }

    const acceptedShares = normalized.shares.filter(
      (s) =>
        !s.memberUserId ||
        Number(s.memberUserId) === Number(req.user.id)
    );

    const invitedShares = normalized.shares.filter(
      (s) =>
        s.memberUserId &&
        Number(s.memberUserId) !== Number(req.user.id)
    );

    const status = computeStatus(acceptedShares);

    const [expResult] = await conn.query(
      `INSERT INTO expenses
       (user_id, listing_id, title, category, date, total_amount, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        listing.listingId,
        cleanTitle,
        category,
        date,
        amount,
        status,
      ]
    );

    const expenseId = expResult.insertId;

    if (listing.listingId) {
      const orderType = isRental ? "reservation" : "purchase";

      await conn.query(
        `INSERT INTO marketplace_orders
         (
           expense_id,
           listing_id,
           order_type,
           quantity,
           status,
           rental_start_date,
           rental_end_date
         )
         VALUES (?, ?, ?, 1, 'awaiting_payment', ?, ?)`,
        [
          expenseId,
          listing.listingId,
          orderType,
          isRental ? rentalStartDate : null,
          isRental ? rentalEndDate : null,
        ]
      );
    }

    await insertShares(conn, expenseId, acceptedShares);

    for (const s of invitedShares) {
      await conn.query(
        `INSERT INTO expense_invitations
         (expense_id, invited_user_id, member_name, amount, invited_by, status)
         VALUES (?, ?, ?, ?, ?, 'pending')`,
        [
          expenseId,
          s.memberUserId,
          s.memberName,
          s.amount,
          req.user.id,
        ]
      );

      await notify(
        conn,
        s.memberUserId,
        "expense_invitation",
        `@${req.user.username} invited you to join "${cleanTitle}". Your proposed share is ${money(s.amount)}.`
      );
    }

    await conn.commit();

    const created = await fetchExpenseById(pool, expenseId, req.user.id);

    res.status(201).json(created);
  } catch (err) {
    await conn.rollback();
    console.error("createExpense error:", err);
    res.status(500).json({
      message: "Database error while creating expense.",
    });
  } finally {
    conn.release();
  }
};

exports.updateExpense = async (req, res) => {
  const id = Number(req.params.id);

  const {
    title,
    category,
    date,
    totalAmount,
    shares,
  } = req.body;

  const cleanTitle = String(title || "").trim();
  const amount = Number(totalAmount);

  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    !cleanTitle ||
    !category ||
    !date ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return res.status(400).json({
      message: "Valid title, category, date, and total amount are required.",
    });
  }

  const normalized = normalizeShares(amount, shares, req.user.id);

  if (normalized.error) {
    return res.status(400).json({ message: normalized.error });
  }

  const status = computeStatus(normalized.shares);
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [existingRows] = await conn.query(
      "SELECT listing_id FROM expenses WHERE id = ? AND user_id = ? FOR UPDATE",
      [id, req.user.id]
    );

    if (existingRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Expense not found." });
    }

    if (await hasPaymentHistory(conn, id)) {
      await conn.rollback();
      return res.status(409).json({
        message:
          "This expense cannot be edited because payment activity or payment history already exists.",
      });
    }

    const [pendingRows] = await conn.query(
      `SELECT id FROM expense_invitations
       WHERE expense_id = ? AND status = 'pending'
       LIMIT 1`,
      [id]
    );

    if (pendingRows.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        message:
          "This expense cannot be edited while invitations are still pending.",
      });
    }

    let nextListingId = existingRows[0].listing_id;

    if (Object.prototype.hasOwnProperty.call(req.body, "listingId")) {
      const listing = await validateListing(conn, req.body.listingId);

      if (listing.error) {
        await conn.rollback();
        return res.status(400).json({ message: listing.error });
      }

      nextListingId = listing.listingId;
    }

    if (!(await linkedUsersAreFriends(conn, req.user.id, normalized.shares))) {
      await conn.rollback();
      return res.status(400).json({
        message: "You can only share a bill with users who are your friends.",
      });
    }

    const [prevRows] = await conn.query(
      `SELECT member_user_id, amount
       FROM expense_shares
       WHERE expense_id = ?
       AND member_user_id IS NOT NULL`,
      [id]
    );

    const prev = new Map(
      prevRows.map((r) => [
        Number(r.member_user_id),
        { amount: Number(r.amount) },
      ])
    );

    await conn.query(
      `UPDATE expenses
       SET listing_id = ?, title = ?, category = ?, date = ?,
           total_amount = ?, status = ?
       WHERE id = ? AND user_id = ?`,
      [
        nextListingId,
        cleanTitle,
        category,
        date,
        amount,
        status,
        id,
        req.user.id,
      ]
    );

    await conn.query(
      "DELETE FROM expense_shares WHERE expense_id = ?",
      [id]
    );

    await insertShares(conn, id, normalized.shares);

    const stillThere = new Set();

    for (const s of normalized.shares) {
      if (!s.memberUserId) continue;

      stillThere.add(Number(s.memberUserId));

      if (Number(s.memberUserId) === Number(req.user.id)) continue;

      const before = prev.get(Number(s.memberUserId));

      if (!before) {
        await notify(
          conn,
          s.memberUserId,
          "expense_shared",
          `@${req.user.username} added you to "${cleanTitle}". Your share is ${money(s.amount)}.`
        );
      } else if (Math.abs(before.amount - s.amount) > 0.001) {
        await notify(
          conn,
          s.memberUserId,
          "expense_updated",
          `@${req.user.username} updated "${cleanTitle}". Your share is now ${money(s.amount)}.`
        );
      }
    }

    for (const userId of prev.keys()) {
      if (
        !stillThere.has(userId) &&
        Number(userId) !== Number(req.user.id)
      ) {
        await notify(
          conn,
          userId,
          "expense_removed",
          `@${req.user.username} removed you from "${cleanTitle}".`
        );
      }
    }

    await conn.commit();

    const updated = await fetchExpenseById(pool, id, req.user.id);

    res.json(updated);
  } catch (err) {
    await conn.rollback();
    console.error("updateExpense error:", err);
    res.status(500).json({
      message: "Database error while updating expense.",
    });
  } finally {
    conn.release();
  }
};

exports.toggleSharePaid = async (req, res) => {
  return res.status(410).json({
    message:
      "Manual payment updates are disabled. Share payments must be confirmed through the FairSplit checkout process.",
  });
};

exports.deleteExpense = async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "Invalid expense ID.",
    });
  }

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      "SELECT title FROM expenses WHERE id = ? AND user_id = ? FOR UPDATE",
      [id, req.user.id]
    );

    if (result.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: "Expense not found.",
      });
    }

    if (await hasPaymentHistory(conn, id)) {
      await conn.rollback();
      return res.status(409).json({
        message:
          "This expense cannot be deleted because payment activity or payment history already exists.",
      });
    }

    const title = result[0].title;

    const [members] = await conn.query(
      `SELECT DISTINCT member_user_id
       FROM expense_shares
       WHERE expense_id = ?
       AND member_user_id IS NOT NULL
       AND member_user_id != ?`,
      [id, req.user.id]
    );

    const [invitations] = await conn.query(
      `SELECT invited_user_id
       FROM expense_invitations
       WHERE expense_id = ?
       AND status = 'pending'`,
      [id]
    );

    await conn.query(
      "DELETE FROM expenses WHERE id = ? AND user_id = ?",
      [id, req.user.id]
    );

    for (const member of members) {
      await notify(
        conn,
        member.member_user_id,
        "expense_deleted",
        `@${req.user.username} deleted the bill "${title}".`
      );
    }

    for (const invitation of invitations) {
      await notify(
        conn,
        invitation.invited_user_id,
        "expense_invitation_cancelled",
        `The invitation to join "${title}" was cancelled.`
      );
    }

    await conn.commit();

    res.json({
      message: "Shared bill and all its shares have been permanently deleted.",
      id,
    });
  } catch (err) {
    await conn.rollback();
    console.error("deleteExpense error:", err);
    res.status(500).json({
      message: "Database error while deleting expense.",
    });
  } finally {
    conn.release();
  }
};