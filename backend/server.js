
require("dotenv").config();
const express = require("express");
const cors = require("cors");

const authMiddleware = require("./middleware/authMiddleware");
const authController = require("./controllers/authController");
const expenseController = require("./controllers/expenseController");
const listingController = require("./controllers/listingController");
const paymentAccountController = require("./controllers/paymentAccountController");
const paymentController = require("./controllers/paymentController");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ app: "FairSplit API", status: "ok" });
});

// Authentication Routes
app.post("/api/auth/register", authController.register);
app.post("/api/auth/login", authController.login);

// Friends Routes
app.get("/api/friends", authMiddleware, authController.getFriends);
app.post("/api/friends", authMiddleware, authController.addFriend);
app.delete("/api/friends/:id", authMiddleware, authController.deleteFriend);

// Friend Request Routes
app.get("/api/friend-requests/incoming", authMiddleware, authController.getIncomingRequests);
app.patch("/api/friend-requests/:id/accept", authMiddleware, authController.acceptFriendRequest);
app.patch("/api/friend-requests/:id/reject", authMiddleware, authController.rejectFriendRequest);

// Notification Routes
app.get("/api/notifications", authMiddleware, authController.getNotifications);
app.patch("/api/notifications/:id/read", authMiddleware, authController.markNotificationRead);

// Expense Routes
app.get("/api/expenses", authMiddleware, expenseController.getExpenses);
app.post("/api/expenses", authMiddleware, expenseController.createExpense);
app.put("/api/expenses/:id", authMiddleware, expenseController.updateExpense);
app.patch("/api/expenses/:id/shares/:shareId", authMiddleware, expenseController.toggleSharePaid);
app.delete("/api/expenses/:id", authMiddleware, expenseController.deleteExpense);

// Payment Account Routes
app.get("/api/payment-accounts", authMiddleware, paymentAccountController.getPaymentAccounts);
app.post("/api/payment-accounts", authMiddleware, paymentAccountController.createPaymentAccount);
app.delete("/api/payment-accounts/:id", authMiddleware, paymentAccountController.deletePaymentAccount);

// Marketplace Routes
app.get("/api/listings", authMiddleware, listingController.getApprovedListings);
app.get("/api/listings/my", authMiddleware, listingController.getMyListings);
app.post("/api/listings", authMiddleware, listingController.createListing);

// Business Application Routes
app.get("/api/business-applications/my", authMiddleware, listingController.getMyBusinessApplication);

// Admin Business Application Routes
app.get("/api/admin/business-applications/pending", authMiddleware, listingController.getPendingBusinessApplications);
app.patch("/api/admin/business-applications/:id/review", authMiddleware, listingController.reviewBusinessApplication);

// Admin Marketplace Routes
app.get("/api/admin/listings/pending", authMiddleware, listingController.getPendingListings);
app.patch("/api/admin/listings/:id/moderate", authMiddleware, listingController.moderateListing);

// Test Payment Routes
app.post(
  "/api/payments/test/checkout",
  authMiddleware,
  paymentController.createTestCheckout
);

app.post(
  "/api/payments/test/:paymentId/complete",
  authMiddleware,
  paymentController.completeTestCheckout
);

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, "127.0.0.1", () => {
  console.log(`Server running on http://127.0.0.1:${PORT}`);
});

server.on("error", (error) => {
  console.error("Server error:", error);
});

