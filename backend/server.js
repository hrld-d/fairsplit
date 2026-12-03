require("dotenv").config();
const express = require("express");
const cors = require("cors");

const authMiddleware = require("./middleware/authMiddleware");
const authController = require("./controllers/authController");
const expenseController = require("./controllers/expenseController");
const expenseInvitationController = require("./controllers/expenseInvitationController");
const listingController = require("./controllers/listingController");
const paymentAccountController = require("./controllers/paymentAccountController");
const paymentController = require("./controllers/paymentController");
const completedPaymentsController = require("./controllers/completedPaymentsController");
const businessOrderRoutes = require("./routes/businessOrderRoutes");
const path = require("path");
const uploadProfile = require("./middleware/uploadProfile");

const app = express();

const allowedOrigins = [
  "https://fairsplit-zeta-one.vercel.app",
  "http://localhost:5173",
  "http://localhost:3000",
  process.env.FRONTEND_URL,
].filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Not allowed by CORS"));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/api/test-business-route", (req, res) => {
  res.json({ message: "Business route is working!" });
});

app.use("/api/business/orders", businessOrderRoutes);

app.get(
  "/api/completed-payments",
  authMiddleware,
  completedPaymentsController.getCompletedPayments
);

app.get("/api/health", (req, res) => {
  res.json({ app: "FairSplit API", status: "ok" });
});

app.post("/api/auth/register", authController.register);
app.post("/api/auth/login", authController.login);

app.get("/api/profile", authMiddleware, authController.getProfile);
app.put("/api/profile", authMiddleware, authController.updateProfile);
app.patch("/api/profile/password", authMiddleware, authController.changePassword);

app.get("/api/friends", authMiddleware, authController.getFriends);
app.post("/api/friends", authMiddleware, authController.addFriend);
app.delete("/api/friends/:id", authMiddleware, authController.deleteFriend);

app.get(
  "/api/friend-requests/incoming",
  authMiddleware,
  authController.getIncomingRequests
);

app.patch(
  "/api/friend-requests/:id/accept",
  authMiddleware,
  authController.acceptFriendRequest
);

app.patch(
  "/api/friend-requests/:id/reject",
  authMiddleware,
  authController.rejectFriendRequest
);

app.get("/api/notifications", authMiddleware, authController.getNotifications);

app.patch(
  "/api/notifications/:id/read",
  authMiddleware,
  authController.markNotificationRead
);

app.get("/api/expenses", authMiddleware, expenseController.getExpenses);
app.post("/api/expenses", authMiddleware, expenseController.createExpense);
app.put("/api/expenses/:id", authMiddleware, expenseController.updateExpense);

app.patch(
  "/api/expenses/:id/shares/:shareId",
  authMiddleware,
  expenseController.toggleSharePaid
);

app.delete("/api/expenses/:id", authMiddleware, expenseController.deleteExpense);

app.get(
  "/api/expense-invitations/incoming",
  authMiddleware,
  expenseInvitationController.getIncomingInvitations
);

app.patch(
  "/api/expense-invitations/:id/accept",
  authMiddleware,
  expenseInvitationController.acceptInvitation
);

app.patch(
  "/api/expense-invitations/:id/reject",
  authMiddleware,
  expenseInvitationController.rejectInvitation
);

app.get(
  "/api/payment-accounts",
  authMiddleware,
  paymentAccountController.getPaymentAccounts
);

app.post(
  "/api/payment-accounts",
  authMiddleware,
  paymentAccountController.createPaymentAccount
);

app.delete(
  "/api/payment-accounts/:id",
  authMiddleware,
  paymentAccountController.deletePaymentAccount
);

app.get("/api/listings", authMiddleware, listingController.getApprovedListings);
app.get("/api/listings/my", authMiddleware, listingController.getMyListings);
app.post("/api/listings", authMiddleware, listingController.createListing);
app.delete("/api/listings/:id", authMiddleware, listingController.deleteListing);

app.get(
  "/api/business-applications/my",
  authMiddleware,
  listingController.getMyBusinessApplication
);

app.get(
  "/api/admin/business-applications/pending",
  authMiddleware,
  listingController.getPendingBusinessApplications
);

app.patch(
  "/api/admin/business-applications/:id/review",
  authMiddleware,
  listingController.reviewBusinessApplication
);

app.get(
  "/api/admin/listings/pending",
  authMiddleware,
  listingController.getPendingListings
);

app.patch(
  "/api/admin/listings/:id/moderate",
  authMiddleware,
  listingController.moderateListing
);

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

app.post(
  "/api/profile/picture",
  authMiddleware,
  uploadProfile.single("profilePicture"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          message: "Please select a profile picture.",
        });
      }

      const profilePicture = `/uploads/profiles/${req.file.filename}`;

      const db = require("./config/db");

      await db.execute(
        "UPDATE users SET profile_picture = ? WHERE id = ?",
        [profilePicture, req.user.id]
      );

      res.json({
        message: "Profile picture uploaded successfully.",
        profilePicture,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({
        message: "Failed to upload profile picture.",
      });
    }
  }
);

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});

server.on("error", (error) => {
  console.error("Server error:", error);
});