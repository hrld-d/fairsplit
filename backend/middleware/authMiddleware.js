const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "fairsplit_super_secret_key_2026";

module.exports = function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ message: "Unauthorized. Please log in." });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    return next();
  } catch {
    return res.status(401).json({ message: "Session expired. Please log in again." });
  }
};