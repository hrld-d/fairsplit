const pool = require("../config/db");

const allowedTypes = [
  "resort",
  "hotel",
  "restaurant",
  "activity",
  "product",
  "rental",
  "other",
];

async function checkAdmin(userId) {
  const [rows] = await pool.query(
    "SELECT role FROM users WHERE id = ? LIMIT 1",
    [userId]
  );

  return rows.length > 0 && rows[0].role === "admin";
}

async function checkApprovedBusinessOwner(userId) {
  const [rows] = await pool.query(
    `SELECT u.role, ba.status AS application_status
     FROM users u
     JOIN business_applications ba ON ba.user_id = u.id
     WHERE u.id = ?
     LIMIT 1`,
    [userId]
  );

  return (
    rows.length > 0 &&
    rows[0].role === "business_owner" &&
    rows[0].application_status === "approved"
  );
}

exports.getApprovedListings = async (req, res) => {
  try {
    const [listings] = await pool.query(
      `SELECT
        l.*,
        u.username AS creator_username
       FROM listings l
       JOIN users u ON u.id = l.created_by
       WHERE l.status = 'approved'
       ORDER BY l.created_at DESC`
    );

    res.json(listings);
  } catch (error) {
    console.error("Get listings error:", error);
    res.status(500).json({ message: "Failed to load listings." });
  }
};

exports.getMyListings = async (req, res) => {
  try {
    const isApprovedOwner = await checkApprovedBusinessOwner(req.user.id);

    if (!isApprovedOwner) {
      return res.status(403).json({
        message: "Approved business owner access required.",
      });
    }

    const [listings] = await pool.query(
      `SELECT *
       FROM listings
       WHERE created_by = ?
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    res.json(listings);
  } catch (error) {
    console.error("Get my listings error:", error);
    res.status(500).json({ message: "Failed to load your listings." });
  }
};

exports.createListing = async (req, res) => {
  try {
    const isApprovedOwner = await checkApprovedBusinessOwner(req.user.id);

    if (!isApprovedOwner) {
      return res.status(403).json({
        message: "Your business must be approved before creating listings.",
      });
    }

    const {
      title,
      description,
      listingType,
      price,
      location,
      imageUrl,
      externalUrl,
    } = req.body;

    if (!title || typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        message: "Listing title is required.",
      });
    }

    if (
      !allowedTypes.includes(listingType) ||
      price === undefined ||
      price === null ||
      !Number.isFinite(Number(price)) ||
      Number(price) < 0
    ) {
      return res.status(400).json({
        message: "Please provide a valid listing type and price.",
      });
    }

    const [result] = await pool.query(
      `INSERT INTO listings
        (
          created_by,
          title,
          description,
          listing_type,
          price,
          location,
          image_url,
          external_url,
          source_type,
          status
        )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        title.trim(),
        description || null,
        listingType,
        Number(price),
        location || null,
        imageUrl || null,
        externalUrl || null,
        "user",
        "approved",
      ]
    );

    res.status(201).json({
      message: "Listing published successfully.",
      listingId: result.insertId,
      status: "approved",
    });
  } catch (error) {
    console.error("Create listing error:", error);
    res.status(500).json({ message: "Failed to create listing." });
  }
};

exports.deleteListing = async (req, res) => {
  try {
    const listingId = Number(req.params.id);

    if (!Number.isInteger(listingId) || listingId <= 0) {
      return res.status(400).json({ message: "Invalid listing ID." });
    }

    const [rows] = await pool.query(
      "SELECT id, created_by FROM listings WHERE id = ? LIMIT 1",
      [listingId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Listing not found." });
    }

    const isAdmin = await checkAdmin(req.user.id);
    const isOwner = Number(rows[0].created_by) === Number(req.user.id);

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        message: "You can only delete your own listings.",
      });
    }

    await pool.query("DELETE FROM listings WHERE id = ?", [listingId]);

    res.json({ message: "Listing deleted successfully." });
  } catch (error) {
    console.error("Delete listing error:", error);
    res.status(500).json({ message: "Failed to delete listing." });
  }
};

exports.getPendingBusinessApplications = async (req, res) => {
  try {
    const isAdmin = await checkAdmin(req.user.id);

    if (!isAdmin) {
      return res.status(403).json({
        message: "Admin access required.",
      });
    }

    const [applications] = await pool.query(
      `SELECT
        ba.*,
        u.username,
        u.email
       FROM business_applications ba
       JOIN users u ON u.id = ba.user_id
       WHERE ba.status = 'pending'
       ORDER BY ba.created_at ASC`
    );

    res.json(applications);
  } catch (error) {
    console.error("Get business applications error:", error);
    res.status(500).json({
      message: "Failed to load business applications.",
    });
  }
};

exports.reviewBusinessApplication = async (req, res) => {
  let connection;

  try {
    const isAdmin = await checkAdmin(req.user.id);

    if (!isAdmin) {
      return res.status(403).json({
        message: "Admin access required.",
      });
    }

    const applicationId = Number(req.params.id);
    const { status } = req.body;

    if (
      !Number.isInteger(applicationId) ||
      applicationId <= 0 ||
      !["approved", "rejected"].includes(status)
    ) {
      return res.status(400).json({
        message: "Invalid application ID or review status.",
      });
    }

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [applications] = await connection.query(
      `SELECT user_id
       FROM business_applications
       WHERE id = ? AND status = 'pending'
       FOR UPDATE`,
      [applicationId]
    );

    if (applications.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        message: "Pending business application not found.",
      });
    }

    const userId = applications[0].user_id;

    await connection.query(
      `UPDATE business_applications
       SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [status, req.user.id, applicationId]
    );

    await connection.query(
      "UPDATE users SET role = ? WHERE id = ?",
      [status === "approved" ? "business_owner" : "user", userId]
    );

    await connection.commit();

    res.json({
      message: `Business application ${status} successfully.`,
      status,
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Review business application error:", error);
    res.status(500).json({
      message: "Failed to review business application.",
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};

exports.getMyBusinessApplication = async (req, res) => {
  try {
    const [applications] = await pool.query(
      `SELECT *
       FROM business_applications
       WHERE user_id = ?
       LIMIT 1`,
      [req.user.id]
    );

    if (applications.length === 0) {
      return res.json(null);
    }

    res.json(applications[0]);
  } catch (error) {
    console.error("Get my business application error:", error);
    res.status(500).json({
      message: "Failed to load your business application.",
    });
  }
};

exports.getPendingListings = async (req, res) => {
  try {
    const isAdmin = await checkAdmin(req.user.id);

    if (!isAdmin) {
      return res.status(403).json({
        message: "Admin access required.",
      });
    }

    const [listings] = await pool.query(
      `SELECT
        l.*,
        u.username AS creator_username
       FROM listings l
       JOIN users u ON u.id = l.created_by
       WHERE l.status = 'pending'
       ORDER BY l.created_at ASC`
    );

    res.json(listings);
  } catch (error) {
    console.error("Get pending listings error:", error);
    res.status(500).json({
      message: "Failed to load pending listings.",
    });
  }
};

exports.moderateListing = async (req, res) => {
  try {
    const isAdmin = await checkAdmin(req.user.id);

    if (!isAdmin) {
      return res.status(403).json({
        message: "Admin access required.",
      });
    }

    const listingId = Number(req.params.id);
    const { status } = req.body;

    if (
      !Number.isInteger(listingId) ||
      listingId <= 0 ||
      !["approved", "rejected"].includes(status)
    ) {
      return res.status(400).json({
        message: "Invalid listing ID or moderation status.",
      });
    }

    const [result] = await pool.query(
      `UPDATE listings
       SET status = ?
       WHERE id = ? AND status = 'pending'`,
      [status, listingId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: "Pending listing not found.",
      });
    }

    res.json({
      message: `Listing ${status} successfully.`,
    });
  } catch (error) {
    console.error("Moderate listing error:", error);
    res.status(500).json({
      message: "Failed to update listing.",
    });
  }
};