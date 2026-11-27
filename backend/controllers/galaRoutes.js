const express = require("express");
const jwt = require("jsonwebtoken");
const galaController = require("../controllers/galaController");

const router = express.Router();

// Same JWT check your other routes use (token payload: id, name, username, email)
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Not authenticated." });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
}

router.use(requireAuth);

router.get("/", galaController.getGalas);
router.post("/", galaController.createGala);
router.delete("/:id", galaController.deleteGala);

module.exports = router;