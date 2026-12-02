
const express = require("express");
const router = express.Router();

const {
  getBusinessOrders,
  updateBusinessOrderStatus,
} = require("../controllers/businessOrderController");

const authMiddleware = require("../middleware/authMiddleware");

router.get("/", authMiddleware, getBusinessOrders);
router.patch("/:id/status", authMiddleware, updateBusinessOrderStatus);

module.exports = router;
