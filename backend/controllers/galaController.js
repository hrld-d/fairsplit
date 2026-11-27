const pool = require("../config/db");

async function notify(db, userId, type, message) {
  await db.query(
    "INSERT INTO notifications (user_id, request_id, type, message) VALUES (?, NULL, ?, ?)",
    [userId, type, message]
  );
}

// GET /api/galas -> galas you own + galas you were added to
exports.getGalas = async (req, res) => {
  try {
    const uid = req.user.id;
    const [galas] = await pool.query(
      `SELECT g.id, g.name, g.owner_id, u.username AS owner_username, g.created_at
       FROM galas g
       JOIN users u ON u.id = g.owner_id
       WHERE g.owner_id = ?
          OR EXISTS (SELECT 1 FROM gala_members m WHERE m.gala_id = g.id AND m.user_id = ?)
       ORDER BY g.created_at DESC, g.id DESC`,
      [uid, uid]
    );
    if (galas.length === 0) return res.json([]);

    const [memberRows] = await pool.query(
      `SELECT m.gala_id, u.id AS user_id, u.name, u.username
       FROM gala_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.gala_id IN (?)
       ORDER BY u.username ASC`,
      [galas.map((g) => g.id)]
    );

    const byGala = new Map();
    for (const m of memberRows) {
      if (!byGala.has(m.gala_id)) byGala.set(m.gala_id, []);
      byGala.get(m.gala_id).push({ userId: m.user_id, name: m.name, username: m.username });
    }

    res.json(
      galas.map((g) => ({
        id: g.id,
        name: g.name,
        ownerId: g.owner_id,
        ownerUsername: g.owner_username,
        isOwner: g.owner_id === uid,
        createdAt: g.created_at,
        members: byGala.get(g.id) || [],
      }))
    );
  } catch (err) {
    console.error("getGalas error:", err);
    res.status(500).json({ message: "Database error loading galas." });
  }
};

// POST /api/galas  { name, memberIds: [userId, ...] }
exports.createGala = async (req, res) => {
  const name = String(req.body.name || "").trim();
  const memberIds = [
    ...new Set(
      (Array.isArray(req.body.memberIds) ? req.body.memberIds : [])
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0 && n !== req.user.id)
    ),
  ];

  if (!name || name.length > 100) {
    return res.status(400).json({ message: "Gala name is required (max 100 characters)." });
  }
  if (memberIds.length === 0) {
    return res.status(400).json({ message: "Pick at least one friend for the gala." });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [friendRows] = await conn.query(
      "SELECT DISTINCT friend_user_id FROM friends WHERE user_id = ? AND friend_user_id IN (?)",
      [req.user.id, memberIds]
    );
    if (friendRows.length !== memberIds.length) {
      await conn.rollback();
      return res.status(400).json({ message: "You can only add users who are your friends." });
    }

    const [result] = await conn.query(
      "INSERT INTO galas (owner_id, name) VALUES (?, ?)",
      [req.user.id, name]
    );
    const galaId = result.insertId;

    await conn.query("INSERT INTO gala_members (gala_id, user_id) VALUES ?", [
      memberIds.map((id) => [galaId, id]),
    ]);

    for (const id of memberIds) {
      await notify(
        conn,
        id,
        "gala_added",
        `@${req.user.username} added you to the gala "${name}".`
      );
    }

    await conn.commit();
    res.status(201).json({ id: galaId, name });
  } catch (err) {
    await conn.rollback();
    console.error("createGala error:", err);
    res.status(500).json({ message: "Database error creating gala." });
  } finally {
    conn.release();
  }
};

// DELETE /api/galas/:id (owner only). Its bills stay, they just lose the gala tag.
exports.deleteGala = async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [galaRows] = await pool.query(
      "SELECT name FROM galas WHERE id = ? AND owner_id = ?",
      [id, req.user.id]
    );
    if (galaRows.length === 0) {
      return res.status(404).json({ message: "Gala not found." });
    }

    const [members] = await pool.query(
      "SELECT user_id FROM gala_members WHERE gala_id = ?",
      [id]
    );

    await pool.query("DELETE FROM galas WHERE id = ? AND owner_id = ?", [id, req.user.id]);

    for (const m of members) {
      await notify(
        pool,
        m.user_id,
        "gala_deleted",
        `@${req.user.username} deleted the gala "${galaRows[0].name}".`
      );
    }

    res.json({ message: "Gala deleted.", id });
  } catch (err) {
    console.error("deleteGala error:", err);
    res.status(500).json({ message: "Database error deleting gala." });
  }
};