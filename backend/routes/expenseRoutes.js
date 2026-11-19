const express = require("express");
const router = express.Router();
const controller = require("../controllers/expenseController");

router.get("/", controller.getExpenses);
router.post("/", controller.createExpense);
router.put("/:id", controller.updateExpense);
router.patch("/:id/shares/:shareId", controller.toggleSharePaid);
router.delete("/:id", controller.deleteExpense);

module.exports = router;