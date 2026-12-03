const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../config/db");

const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;

function signToken(user) {
  const secret = process.env.JWT_SECRET || "fairsplit_super_secret_key_2026";
  return jwt.sign(
    {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role || "user",
    },
    secret,
    { expiresIn: "7d" }
  );
}

exports.register = async (req, res) => {
  const username = String(req.body.username || "").trim().toLowerCase();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const name = username;
  const accountType = req.body.accountType || "user";

  const {
    businessName,
    businessType,
    businessAddress,
    contactNumber,
    description,
  } = req.body;

  if (!username || !email || password.length < 6) {
    return res.status(400).json({
      message: "Username, email, and a password (min 6 characters) are required.",
    });
  }

  if (!USERNAME_REGEX.test(username)) {
    return res.status(400).json({
      message: "Username must be 3–30 characters using only lowercase letters, numbers, or underscores.",
    });
  }

  if (!["user", "business_owner"].includes(accountType)) {
    return res.status(400).json({ message: "Invalid account type." });
  }

  if (
    accountType === "business_owner" &&
    (!businessName || !businessType || !businessAddress || !contactNumber)
  ) {
    return res.status(400).json({
      message: "Please complete all required business information.",
    });
  }

  const connection = await pool.getConnection();

  try {
    const [existing] = await connection.query(
      "SELECT id, email, username FROM users WHERE email = ? OR username = ?",
      [email, username]
    );

    if (existing.length > 0) {
      const emailTaken = existing.some((u) => u.email === email);
      const usernameTaken = existing.some((u) => u.username === username);

      if (emailTaken && usernameTaken) {
        return res.status(409).json({
          message: "Email and username are already taken.",
        });
      }

      if (usernameTaken) {
        return res.status(409).json({
          message: "That username is already taken. Choose another.",
        });
      }

      return res.status(409).json({
        message: "Email is already registered.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO users (name, username, email, password_hash)
       VALUES (?, ?, ?, ?)`,
      [name, username, email, passwordHash]
    );

    const userId = result.insertId;

    if (accountType === "business_owner") {
      await connection.query(
        `INSERT INTO business_applications
          (user_id, business_name, business_type, business_address,
           contact_number, description)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          userId,
          businessName.trim(),
          businessType,
          businessAddress.trim(),
          contactNumber.trim(),
          description || null,
        ]
      );
    }

    await connection.commit();

    const user = {
      id: userId,
      name,
      username,
      email,
      role: "user",
    };

    const token = signToken(user);

    return res.status(201).json({
      token,
      user,
      applicationStatus:
        accountType === "business_owner" ? "pending" : null,
      message:
        accountType === "business_owner"
          ? "Registration successful. Your business application is awaiting admin approval."
          : "Registration successful.",
    });
  } catch (err) {
    await connection.rollback();

    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        message: "Username or email already exists.",
      });
    }

    console.error("register error:", err);
    return res.status(500).json({
      message: "Database error during registration.",
      code: err.code || "REGISTER_ERROR",
    });
  } finally {
    connection.release();
  }
};

exports.login = async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");

  if (!email || !password) {
    return res.status(400).json({
      message: "Email and password are required.",
    });
  }

  try {
    const [rows] = await pool.query(
      `SELECT id, name, username, email, password_hash, role
       FROM users
       WHERE LOWER(email) = ?
       LIMIT 1`,
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const userRow = rows[0];
    const storedPassword = String(userRow.password_hash || "");

    const match = storedPassword.startsWith("$2")
      ? await bcrypt.compare(password, storedPassword)
      : password === storedPassword;

    if (!match) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const user = {
      id: userRow.id,
      name: userRow.name,
      username: userRow.username,
      email: userRow.email,
      role: userRow.role || "user",
    };

    const token = signToken(user);

    return res.json({ token, user });
  } catch (err) {
    console.error("login error:", err.code || err.message, err);
    return res.status(500).json({
      message: "Database error during login.",
      code: err.code || "LOGIN_ERROR",
    });
  }
};

exports.getFriends = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT
        f.id,
        u.id AS friendUserId,
        u.name,
        u.username,
        u.profile_picture AS profilePicture
       FROM friends f
       JOIN users u ON u.id = f.friend_user_id
       WHERE f.user_id = ?
       ORDER BY u.username ASC`,
      [req.user.id]
    );

    return res.json(rows);
  } catch (err) {
    console.error("getFriends error:", err);
    return res.status(500).json({
      message: "Database error loading friends.",
    });
  }
};

exports.addFriend = async (req, res) => {
  const username = String(req.body.username || "").trim().toLowerCase().replace(/^@/, "");

  if (!username) {
    return res.status(400).json({ message: "Please enter a username." });
  }

  try {
    const [targetRows] = await pool.query(
      "SELECT id, username FROM users WHERE username = ?",
      [username]
    );

    if (targetRows.length === 0) {
      return res.status(404).json({ message: `No user found with username "@${username}".` });
    }

    const targetUser = targetRows[0];

    if (targetUser.id === req.user.id) {
      return res.status(400).json({ message: "You cannot add yourself." });
    }

    const [existingFriend] = await pool.query(
      `SELECT id FROM friends
       WHERE (user_id = ? AND friend_user_id = ?)
          OR (user_id = ? AND friend_user_id = ?)`,
      [req.user.id, targetUser.id, targetUser.id, req.user.id]
    );

    if (existingFriend.length > 0) {
      return res.status(409).json({ message: "You are already friends." });
    }

    const [existingRequest] = await pool.query(
      `SELECT id, sender_id, receiver_id, status
       FROM friend_requests
       WHERE (sender_id = ? AND receiver_id = ?)
          OR (sender_id = ? AND receiver_id = ?)`,
      [req.user.id, targetUser.id, targetUser.id, req.user.id]
    );

    if (existingRequest.length > 0) {
      const request = existingRequest[0];

      if (request.status === "pending") {
        return res.status(409).json({
          message: request.sender_id === req.user.id
            ? "Friend request already sent."
            : "This user has already sent you a request. Check your incoming requests.",
        });
      }

      await pool.query("DELETE FROM friend_requests WHERE id = ?", [request.id]);
    }

    const [result] = await pool.query(
      "INSERT INTO friend_requests (sender_id, receiver_id) VALUES (?, ?)",
      [req.user.id, targetUser.id]
    );

    await pool.query(
      `INSERT INTO notifications (user_id, request_id, type, message)
       VALUES (?, ?, 'friend_request', ?)`,
      [
        targetUser.id,
        result.insertId,
        `@${req.user.username || "A user"} sent you a friend request.`,
      ]
    );

    return res.status(201).json({
      message: "Friend request sent.",
      requestId: result.insertId,
    });
  } catch (err) {
    console.error("addFriend error:", err);
    return res.status(500).json({ message: "Database error sending friend request." });
  }
};

exports.getIncomingRequests = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT fr.id, fr.sender_id AS senderId, u.username, fr.created_at
       FROM friend_requests fr
       JOIN users u ON u.id = fr.sender_id
       WHERE fr.receiver_id = ? AND fr.status = 'pending'
       ORDER BY fr.created_at DESC`,
      [req.user.id]
    );

    return res.json(rows);
  } catch (err) {
    console.error("getIncomingRequests error:", err);
    return res.status(500).json({ message: "Database error loading friend requests." });
  }
};

exports.acceptFriendRequest = async (req, res) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [requests] = await connection.query(
      `SELECT fr.id, fr.sender_id, fr.receiver_id, u.username
       FROM friend_requests fr
       JOIN users u ON u.id = fr.receiver_id
       WHERE fr.id = ? AND fr.receiver_id = ? AND fr.status = 'pending'
       FOR UPDATE`,
      [Number(req.params.id), req.user.id]
    );

    if (requests.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: "Pending friend request not found." });
    }

    const request = requests[0];

    await connection.query(
      "UPDATE friend_requests SET status = 'accepted' WHERE id = ?",
      [request.id]
    );

    await connection.query(
      `INSERT IGNORE INTO friends (user_id, friend_user_id)
       VALUES (?, ?), (?, ?)`,
      [request.sender_id, request.receiver_id, request.receiver_id, request.sender_id]
    );

    await connection.query(
      `INSERT INTO notifications (user_id, request_id, type, message)
       VALUES (?, ?, 'friend_accepted', ?)`,
      [
        request.sender_id,
        request.id,
        `@${request.username} accepted your friend request.`,
      ]
    );

    await connection.commit();
    return res.json({ message: "Friend request accepted." });
  } catch (err) {
    await connection.rollback();
    console.error("acceptFriendRequest error:", err);
    return res.status(500).json({ message: "Database error accepting friend request." });
  } finally {
    connection.release();
  }
};

exports.rejectFriendRequest = async (req, res) => {
  try {
    const [requests] = await pool.query(
      `SELECT fr.id, fr.sender_id, u.username
       FROM friend_requests fr
       JOIN users u ON u.id = fr.receiver_id
       WHERE fr.id = ? AND fr.receiver_id = ? AND fr.status = 'pending'`,
      [Number(req.params.id), req.user.id]
    );

    if (requests.length === 0) {
      return res.status(404).json({ message: "Pending friend request not found." });
    }

    const request = requests[0];

    await pool.query(
      "UPDATE friend_requests SET status = 'rejected' WHERE id = ?",
      [request.id]
    );

    await pool.query(
      `INSERT INTO notifications (user_id, request_id, type, message)
       VALUES (?, ?, 'friend_rejected', ?)`,
      [
        request.sender_id,
        request.id,
        `@${request.username} declined your friend request.`,
      ]
    );

    return res.json({ message: "Friend request rejected." });
  } catch (err) {
    console.error("rejectFriendRequest error:", err);
    return res.status(500).json({ message: "Database error rejecting friend request." });
  }
};

exports.getNotifications = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, type, message, is_read AS isRead, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    return res.json(rows);
  } catch (err) {
    console.error("getNotifications error:", err);
    return res.status(500).json({ message: "Database error loading notifications." });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    const [result] = await pool.query(
      "UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?",
      [Number(req.params.id), req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Notification not found." });
    }

    return res.json({ message: "Notification marked as read." });
  } catch (err) {
    console.error("markNotificationRead error:", err);
    return res.status(500).json({ message: "Database error updating notification." });
  }
};

exports.deleteFriend = async (req, res) => {
  try {
    const friendId = Number(req.params.id);

    const [rows] = await pool.query(
      "SELECT friend_user_id FROM friends WHERE id = ? AND user_id = ?",
      [friendId, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Friend not found." });
    }

    const friendUserId = rows[0].friend_user_id;

    await pool.query(
      `DELETE FROM friends
       WHERE (user_id = ? AND friend_user_id = ?)
          OR (user_id = ? AND friend_user_id = ?)`,
      [req.user.id, friendUserId, friendUserId, req.user.id]
    );

    return res.json({ message: "Friend removed." });
  } catch (err) {
    console.error("deleteFriend error:", err);
    return res.status(500).json({ message: "Database error removing friend." });
  }
};

exports.getProfile = async (req, res) => {
  try {
    const [users] = await pool.query(
      `SELECT id, name, username, email, role, contact_number AS contactNumber,
              profile_picture AS profilePicture, created_at AS createdAt
       FROM users
       WHERE id = ?`,
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: "Account not found." });
    }

    const user = users[0];

    if (user.role === "business_owner") {
      const [businessRows] = await pool.query(
        `SELECT business_name AS businessName,
                business_type AS businessType,
                business_address AS businessAddress,
                contact_number AS contactNumber,
                description,
                profile_picture AS profilePicture,
                status
         FROM business_applications
         WHERE user_id = ?`,
        [req.user.id]
      );

      return res.json({
        ...user,
        business: businessRows[0] || null,
      });
    }

    return res.json(user);
  } catch (err) {
    console.error("getProfile error:", err);
    return res.status(500).json({ message: "Database error loading profile." });
  }
};

exports.updateProfile = async (req, res) => {
  const name = String(req.body.name || "").trim();
  const username = String(req.body.username || "").trim().toLowerCase();
  const email = String(req.body.email || "").trim().toLowerCase();
  const contactNumber = String(req.body.contactNumber || "").trim();
  const profilePicture = String(req.body.profilePicture || "").trim();

  if (!name || !username || !email) {
    return res.status(400).json({
      message: "Name, username, and email are required.",
    });
  }

  if (!USERNAME_REGEX.test(username)) {
    return res.status(400).json({
      message: "Username must be 3–30 characters using only lowercase letters, numbers, or underscores.",
    });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: "Please enter a valid email address." });
  }

  const connection = await pool.getConnection();

  try {
    const [duplicates] = await connection.query(
      "SELECT id, username, email FROM users WHERE (username = ? OR email = ?) AND id <> ?",
      [username, email, req.user.id]
    );

    if (duplicates.some((row) => row.username === username)) {
      return res.status(409).json({ message: "That username is already taken." });
    }

    if (duplicates.some((row) => row.email === email)) {
      return res.status(409).json({ message: "That email is already registered." });
    }

    await connection.beginTransaction();

    await connection.query(
      `UPDATE users
       SET name = ?, username = ?, email = ?, contact_number = ?, profile_picture = ?
       WHERE id = ?`,
      [
        name,
        username,
        email,
        contactNumber || null,
        profilePicture || null,
        req.user.id,
      ]
    );

    if (req.user.role === "business_owner") {
      const businessName = String(req.body.businessName || "").trim();
      const businessType = String(req.body.businessType || "").trim();
      const businessAddress = String(req.body.businessAddress || "").trim();
      const businessContactNumber = String(
        req.body.businessContactNumber || contactNumber
      ).trim();
      const description = String(req.body.description || "").trim();

      if (
        !businessName ||
        !businessType ||
        !businessAddress ||
        !businessContactNumber
      ) {
        await connection.rollback();
        return res.status(400).json({
          message: "Please complete all required business information.",
        });
      }

      await connection.query(
        `UPDATE business_applications
         SET business_name = ?, business_type = ?, business_address = ?,
             contact_number = ?, description = ?, profile_picture = ?
         WHERE user_id = ?`,
        [
          businessName,
          businessType,
          businessAddress,
          businessContactNumber,
          description || null,
          profilePicture || null,
          req.user.id,
        ]
      );
    }

    await connection.commit();

    const [updatedRows] = await connection.query(
      `SELECT id, name, username, email, role, contact_number AS contactNumber,
              profile_picture AS profilePicture, created_at AS createdAt
       FROM users
       WHERE id = ?`,
      [req.user.id]
    );

    return res.json({
      message: "Profile updated successfully.",
      user: updatedRows[0],
    });
  } catch (err) {
    await connection.rollback();
    console.error("updateProfile error:", err);
    return res.status(500).json({ message: "Database error updating profile." });
  } finally {
    connection.release();
  }
};

exports.changePassword = async (req, res) => {
  const currentPassword = String(req.body.currentPassword || "");
  const newPassword = String(req.body.newPassword || "");

  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      message: "Current password and new password are required.",
    });
  }

  if (newPassword.length < 6) {
    return res.status(400).json({
      message: "New password must be at least 6 characters.",
    });
  }

  try {
    const [rows] = await pool.query(
      "SELECT password_hash FROM users WHERE id = ?",
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Account not found." });
    }

    const matches = await bcrypt.compare(
      currentPassword,
      rows[0].password_hash
    );

    if (!matches) {
      return res.status(400).json({ message: "Current password is incorrect." });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await pool.query(
      "UPDATE users SET password_hash = ? WHERE id = ?",
      [passwordHash, req.user.id]
    );

    return res.json({ message: "Password changed successfully." });
  } catch (err) {
    console.error("changePassword error:", err);
    return res.status(500).json({ message: "Database error changing password." });
  }
};