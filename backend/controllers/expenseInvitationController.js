const pool = require("../config/db");

async function notify(db, userId, type, message) {
  if (!userId) return;

  await db.query(
    `INSERT INTO notifications
     (user_id, request_id, type, message)
     VALUES (?, NULL, ?, ?)`,
    [userId, type, message]
  );
}

exports.getIncomingInvitations = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT
         i.id,
         i.expense_id,
         i.member_name,
         i.amount,
         i.status,
         i.created_at,
         e.title AS expense_title,
         e.category,
         e.date,
         e.total_amount,
         u.username AS inviter_username,
         l.title AS listing_title,
         l.listing_type
       FROM expense_invitations i
       JOIN expenses e ON e.id = i.expense_id
       JOIN users u ON u.id = i.invited_by
       LEFT JOIN listings l ON l.id = e.listing_id
       WHERE i.invited_user_id = ?
       AND i.status = 'pending'
       ORDER BY i.created_at DESC`,
      [req.user.id]
    );

    res.json(
      rows.map((row) => ({
        id: row.id,
        expenseId: row.expense_id,
        memberName: row.member_name,
        amount: Number(row.amount),
        status: row.status,
        createdAt: row.created_at,
        expenseTitle: row.expense_title,
        category: row.category,
        date: row.date,
        totalAmount: Number(row.total_amount),
        inviterUsername: row.inviter_username,
        listingTitle: row.listing_title,
        listingType: row.listing_type,
      }))
    );
  } catch (err) {
    console.error("getIncomingInvitations error:", err);
    res.status(500).json({
      message: "Unable to load invitations.",
    });
  }
};

exports.acceptInvitation = async (req, res) => {
  const invitationId = Number(req.params.id);
  const conn = await pool.getConnection();

  if (!Number.isInteger(invitationId) || invitationId <= 0) {
    conn.release();
    return res.status(400).json({
      message: "Invalid invitation ID.",
    });
  }

  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT
         i.id,
         i.expense_id,
         i.member_name,
         i.amount,
         i.invited_by,
         i.status,
         e.title
       FROM expense_invitations i
       JOIN expenses e ON e.id = i.expense_id
       WHERE i.id = ?
       AND i.invited_user_id = ?
       FOR UPDATE`,
      [invitationId, req.user.id]
    );

    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: "Invitation not found.",
      });
    }

    const invitation = rows[0];

    if (invitation.status !== "pending") {
      await conn.rollback();
      return res.status(409).json({
        message: "This invitation has already been answered.",
      });
    }

    const [existingShares] = await conn.query(
      `SELECT id
       FROM expense_shares
       WHERE expense_id = ?
       AND member_user_id = ?
       LIMIT 1`,
      [invitation.expense_id, req.user.id]
    );

    if (existingShares.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        message: "You are already a participant in this ambagan.",
      });
    }

    await conn.query(
      `INSERT INTO expense_shares
       (expense_id, member_name, member_user_id, amount, is_paid, payment_method, paid_at)
       VALUES (?, ?, ?, ?, 0, NULL, NULL)`,
      [
        invitation.expense_id,
        invitation.member_name,
        req.user.id,
        invitation.amount,
      ]
    );

    await conn.query(
      `UPDATE expense_invitations
       SET status = 'accepted', responded_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [invitationId]
    );

    await conn.query(
      `UPDATE expenses
       SET status = 'Pending'
       WHERE id = ?`,
      [invitation.expense_id]
    );

    await notify(
      conn,
      invitation.invited_by,
      "expense_invitation_accepted",
      `@${req.user.username} accepted your invitation to "${invitation.title}".`
    );

    await conn.commit();

    res.json({
      message: "Invitation accepted. You are now a participant.",
      expenseId: invitation.expense_id,
    });
  } catch (err) {
    await conn.rollback();
    console.error("acceptInvitation error:", err);
    res.status(500).json({
      message: "Unable to accept invitation.",
    });
  } finally {
    conn.release();
  }
};

exports.rejectInvitation = async (req, res) => {
  const invitationId = Number(req.params.id);
  const conn = await pool.getConnection();

  if (!Number.isInteger(invitationId) || invitationId <= 0) {
    conn.release();
    return res.status(400).json({
      message: "Invalid invitation ID.",
    });
  }

  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT
         i.id,
         i.expense_id,
         i.invited_by,
         i.status,
         e.title
       FROM expense_invitations i
       JOIN expenses e ON e.id = i.expense_id
       WHERE i.id = ?
       AND i.invited_user_id = ?
       FOR UPDATE`,
      [invitationId, req.user.id]
    );

    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        message: "Invitation not found.",
      });
    }

    const invitation = rows[0];

    if (invitation.status !== "pending") {
      await conn.rollback();
      return res.status(409).json({
        message: "This invitation has already been answered.",
      });
    }

    await conn.query(
      `UPDATE expense_invitations
       SET status = 'rejected', responded_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [invitationId]
    );

    await notify(
      conn,
      invitation.invited_by,
      "expense_invitation_rejected",
      `@${req.user.username} declined your invitation to "${invitation.title}".`
    );

    await conn.commit();

    res.json({
      message: "Invitation rejected.",
      expenseId: invitation.expense_id,
    });
  } catch (err) {
    await conn.rollback();
    console.error("rejectInvitation error:", err);
    res.status(500).json({
      message: "Unable to reject invitation.",
    });
  } finally {
    conn.release();
  }
};