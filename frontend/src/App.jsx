
import { useEffect, useMemo, useState } from "react";
import AuthScreen from "./components/AuthScreen";
import BalancesSection from "./components/BalancesSection";
import ExpenseForm from "./components/ExpenseForm";
import ExpensesList from "./components/ExpensesList";
import FriendRequests from "./components/FriendRequests";
import FriendsSection from "./components/FriendsSection";
import NotificationBell from "./components/NotificationBell";
import SummaryCards from "./components/SummaryCards";
import Marketplace from "./components/Marketplace";
import AdminApplications from "./components/AdminApplications";
import CompletedPayments from "./components/CompletedPayments";
import BusinessOrders from "./components/BusinessOrders";
import Profile from "./components/Profile";

import {
  deleteExpenseById,
  getExpenses,
  getFriends,
  getIncomingRequests,
  getNotifications,
  markNotificationRead,
  respondToFriendRequest,
  saveExpense,
  createTestCheckout,
  completeTestCheckout,
  getIncomingInvitations,
  acceptExpenseInvitation,
  rejectExpenseInvitation,
} from "./services/api";

const USER_TABS = [
  { id: "overview", label: "Overview" },
  { id: "bills", label: "Bills" },
  { id: "friends", label: "Friends" },
  { id: "marketplace", label: "Marketplace" },
  { id: "completed-payments", label: "Completed Payments" },
];

export default function App() {
  const [token, setToken] = useState(
    () => localStorage.getItem("fairsplit_token") || ""
  );

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("fairsplit_user") || "null");
    } catch {
      return null;
    }
  });

  const [view, setView] = useState(() => {
    try {
      const savedUser = JSON.parse(
        localStorage.getItem("fairsplit_user") || "null"
      );

      if (savedUser?.role === "business_owner") return "business-orders";
      if (savedUser?.role === "admin") return "admin";
    } catch {}

    return "overview";
  });

  const [profileOpen, setProfileOpen] = useState(false);
  const [friends, setFriends] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState("GCash");

  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Food");
  const [date, setDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [totalAmount, setTotalAmount] = useState("");
  const [splitMode, setSplitMode] = useState("equal");
  const [members, setMembers] = useState([]);
  const [selectedListing, setSelectedListing] = useState(null);
  const [rentalStartDate, setRentalStartDate] = useState("");
  const [rentalEndDate, setRentalEndDate] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isBusinessOwner = user?.role === "business_owner";
  const isAdmin = user?.role === "admin";

  function handleAuthSuccess({
    token: nextToken,
    user: nextUser,
    loginPortal,
  }) {
    localStorage.setItem("fairsplit_token", nextToken);
    localStorage.setItem("fairsplit_user", JSON.stringify(nextUser));

    setToken(nextToken);
    setUser(nextUser);

    if (nextUser?.role === "admin") {
      setView("admin");
    } else if (
      nextUser?.role === "business_owner" ||
      loginPortal === "business_owner"
    ) {
      setView("business-orders");
    } else {
      setView("overview");
    }
  }

  function handleLogout() {
    localStorage.removeItem("fairsplit_token");
    localStorage.removeItem("fairsplit_user");

    setToken("");
    setUser(null);
    setProfileOpen(false);
    setFriends([]);
    setNotifications([]);
    setIncomingRequests([]);
    setInvitations([]);
    setExpenses([]);
    setMembers([]);
    setSelectedListing(null);
    setRentalStartDate("");
    setRentalEndDate("");
    setView("overview");
    setError("");
    setFormError("");
  }

  function handleUserUpdated(updatedUser) {
    localStorage.setItem("fairsplit_user", JSON.stringify(updatedUser));
    setUser(updatedUser);
  }

  async function loadFriends() {
    if (!token || isAdmin || isBusinessOwner) return;

    try {
      const list = await getFriends(token);
      setFriends(list);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }

  async function loadNotifications() {
    if (!token || isAdmin) return;

    try {
      const list = await getNotifications(token);
      setNotifications(list);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }

  async function loadIncomingRequests() {
    if (!token || isAdmin || isBusinessOwner) return;

    try {
      const list = await getIncomingRequests(token);
      setIncomingRequests(list);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }

  async function loadIncomingInvitations() {
    if (!token || isAdmin || isBusinessOwner) return;

    try {
      const list = await getIncomingInvitations(token);
      setInvitations(list);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }

  async function handleMarkNotificationRead(id) {
    try {
      await markNotificationRead(token, id);
      await loadNotifications();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRespondToRequest(requestId, action) {
    try {
      await respondToFriendRequest(token, requestId, action);

      await Promise.all([
        loadIncomingRequests(),
        loadFriends(),
        loadNotifications(),
      ]);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRespondToInvitation(invitationId, action) {
    try {
      if (action === "accept") {
        await acceptExpenseInvitation(token, invitationId);
      } else if (action === "reject") {
        await rejectExpenseInvitation(token, invitationId);
      } else {
        return;
      }

      await Promise.all([
        loadIncomingInvitations(),
        loadNotifications(),
        loadExpenses(true),
      ]);

      setError("");
    } catch (err) {
      setError(err.message || "Unable to respond to invitation.");
    }
  }

  async function loadExpenses(silent = false) {
    if (!token || isAdmin || isBusinessOwner) return;

    if (!silent) setLoading(true);
    setError("");

    try {
      const list = await getExpenses(token, {
        search,
        category: categoryFilter,
        status: statusFilter,
      });

      setExpenses(list);
    } catch (err) {
      if (err.status === 401) {
        handleLogout();
        return;
      }

      setError(err.message || "Unable to connect to backend.");
    } finally {
      if (!silent) setLoading(false);
    }
  }

  useEffect(() => {
    if (!token || isAdmin) return;

    loadNotifications();

    if (!isBusinessOwner) {
      loadFriends();
      loadIncomingRequests();
      loadIncomingInvitations();
    }
  }, [token, user?.role]);

  useEffect(() => {
    if (!token || isAdmin || isBusinessOwner) return;

    loadExpenses();
  }, [token, user?.role, search, categoryFilter, statusFilter]);

  useEffect(() => {
    if (!token || isAdmin) return;

    const timer = setInterval(() => {
      loadNotifications();

      if (!isBusinessOwner) {
        loadIncomingRequests();
        loadIncomingInvitations();
        loadExpenses(true);
      }
    }, 30000);

    return () => clearInterval(timer);
  }, [token, user?.role, search, categoryFilter, statusFilter]);

  function applyEqualSplit(nextTotal, nextMembers) {
    const amt = Number(nextTotal);
    const count = nextMembers.length;

    if (!amt || amt <= 0 || count === 0) {
      return nextMembers.map((m) => ({ ...m, amount: "" }));
    }

    const baseShare = Number((amt / count).toFixed(2));
    const remainder = Number((amt - baseShare * count).toFixed(2));

    return nextMembers.map((m, idx) => ({
      ...m,
      amount:
        idx === 0
          ? (baseShare + remainder).toFixed(2)
          : baseShare.toFixed(2),
    }));
  }

  function handleTotalAmountChange(value) {
    setTotalAmount(value);

    if (splitMode === "equal") {
      setMembers((prev) => applyEqualSplit(value, prev));
    }
  }

  function handleSplitModeChange(mode) {
    setSplitMode(mode);

    if (mode === "equal") {
      setMembers((prev) => applyEqualSplit(totalAmount, prev));
    }
  }

  function handleAddMember(presetName = "", presetUserId = null) {
    const updated = [
      ...members,
      {
        memberName: presetName,
        memberUserId: presetUserId,
        amount: "",
        isPaid: false,
        paymentMethod: defaultPaymentMethod,
      },
    ];

    setMembers(
      splitMode === "equal"
        ? applyEqualSplit(totalAmount, updated)
        : updated
    );
  }

  function handleRemoveMember(index) {
    if (index === 0 || members.length <= 1) return;

    const updated = members.filter((_, idx) => idx !== index);

    setMembers(
      splitMode === "equal"
        ? applyEqualSplit(totalAmount, updated)
        : updated
    );
  }

  function handleMemberChange(index, field, value) {
    if (index === 0 && (field === "memberName" || field === "memberUserId")) {
      return;
    }

    const updated = members.map((m, idx) => {
      if (idx !== index) return m;

      if (field === "memberUserId") {
        const friend = friends.find(
          (f) => String(f.friendUserId) === String(value)
        );

        return {
          ...m,
          memberUserId: friend ? friend.friendUserId : null,
          memberName: friend
            ? friend.username || friend.name || m.memberName
            : m.memberName,
        };
      }

      return {
        ...m,
        [field]: value,
      };
    });

    if (field === "amount") setSplitMode("custom");

    setMembers(updated);
  }

  function createInitialMembers() {
    const ownerName = user?.username || user?.name || "You";

    const initialMembers = [
      {
        memberName: ownerName,
        memberUserId: user?.id || null,
        amount: "",
        isPaid: false,
        paymentMethod: defaultPaymentMethod,
      },
    ];

    if (friends.length > 0) {
      const firstFriend = friends[0];

      initialMembers.push({
        memberName: firstFriend.username || firstFriend.name || "",
        memberUserId: firstFriend.friendUserId || null,
        amount: "",
        isPaid: false,
        paymentMethod: defaultPaymentMethod,
      });
    }

    return initialMembers;
  }

  function resetForm() {
    setRentalStartDate("");
    setRentalEndDate("");
    setEditingId(null);
    setTitle("");
    setCategory("Food");
    setDate(new Date().toISOString().slice(0, 10));
    setTotalAmount("");
    setSplitMode("equal");
    setMembers(createInitialMembers());
    setSelectedListing(null);
    setFormError("");
  }

  function handleAddListingToAmbagan(listing) {
    if (isBusinessOwner) return;

    const amount = Number(listing.price || 0);
    const initialMembers = createInitialMembers();

    setRentalStartDate("");
    setRentalEndDate("");
    setEditingId(null);
    setSelectedListing(listing);
    setTitle(listing.title || "");
    setCategory("Other");
    setDate(new Date().toISOString().slice(0, 10));
    setTotalAmount(amount > 0 ? String(amount) : "");
    setSplitMode("equal");
    setMembers(applyEqualSplit(amount, initialMembers));
    setFormError("");
    setError("");
    setView("bills");
  }

  function startEdit(expense) {
    setSelectedListing(expense.listing || null);
    setRentalStartDate(expense.marketplaceOrder?.rentalStartDate || "");
    setRentalEndDate(expense.marketplaceOrder?.rentalEndDate || "");
    setEditingId(expense.id);
    setTitle(expense.title);
    setCategory(expense.category);
    setDate(expense.date);
    setTotalAmount(String(expense.totalAmount));
    setSplitMode("custom");

    const existingShares = expense.shares.map((s) => ({
      id: s.id,
      memberUserId: s.memberUserId || null,
      memberName: s.memberName,
      amount: String(s.amount),
      isPaid: Boolean(s.isPaid),
      paymentMethod: s.paymentMethod || defaultPaymentMethod,
      paidAt: s.paidAt || null,
    }));

    setMembers(existingShares);
    setFormError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    if (members.length === 0) {
      setFormError("Add at least one member to this ambagan.");
      return;
    }

    if (selectedListing?.listing_type === "rental") {
      if (!rentalStartDate || !rentalEndDate) {
        setFormError("Please select rental start and end dates.");
        return;
      }

      if (rentalEndDate < rentalStartDate) {
        setFormError("Rental end date cannot be earlier than start date.");
        return;
      }
    }

    setSubmitting(true);

    const payload = {
      title,
      category,
      date,
      totalAmount: Number(totalAmount),
      listingId: selectedListing?.id || null,
      rentalStartDate:
        selectedListing?.listing_type === "rental"
          ? rentalStartDate
          : null,
      rentalEndDate:
        selectedListing?.listing_type === "rental"
          ? rentalEndDate
          : null,
      shares: members.map((m, index) => ({
        id: m.id,
        memberUserId:
          index === 0
            ? Number(user?.id)
            : m.memberUserId &&
                Number(m.memberUserId) !== Number(user?.id)
              ? Number(m.memberUserId)
              : null,
        memberName:
          String(m.memberName || "").trim() ||
          (index === 0 ? user?.username || user?.name || "You" : ""),
        amount: Number(m.amount),
        isPaid: Boolean(m.isPaid),
        paymentMethod: m.paymentMethod || defaultPaymentMethod,
        paidAt: m.paidAt || null,
      })),
    };

    try {
      await saveExpense(token, payload, editingId);
      resetForm();

      await Promise.all([
        loadExpenses(),
        loadNotifications(),
      ]);
    } catch (err) {
      setFormError(err.message || "Could not save expense.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePayShare(expenseId, shareId) {
    try {
      const checkout = await createTestCheckout(
        token,
        expenseId,
        shareId
      );

      const confirmed = window.confirm(
        `TEST CHECKOUT\n\nAmount: ₱${Number(checkout.amount).toFixed(2)}\n\nThis is a simulated payment. No real money will be charged.\n\nContinue?`
      );

      if (!confirmed) return;

      await completeTestCheckout(token, checkout.paymentId);
      await loadExpenses();

      setError("");
      window.alert(
        "Test payment successful! Your share is now marked as Paid."
      );
    } catch (err) {
      setError(err.message || "Payment failed. Please try again.");
    }
  }

  async function handleDelete(expenseId) {
    try {
      await deleteExpenseById(token, expenseId);

      if (editingId === expenseId) resetForm();

      await loadExpenses();
      await loadNotifications();
    } catch (err) {
      setError(err.message || "Failed to delete expense.");
    }
  }

  const activeExpenses = useMemo(
    () =>
      expenses.filter(
        (exp) => String(exp.status || "").toLowerCase() !== "settled"
      ),
    [expenses]
  );

  const {
    totalShared,
    totalCollected,
    totalPending,
    memberBalances,
  } = useMemo(() => {
    let shared = 0;
    let collected = 0;
    let pending = 0;
    const balanceMap = new Map();

    for (const exp of expenses) {
      shared += Number(exp.totalAmount || 0);

      for (const share of exp.shares || []) {
        const rawName = (share.memberName || "Unnamed").trim();
        const key = rawName.toLowerCase();
        const amt = Number(share.amount || 0);

        if (!balanceMap.has(key)) {
          balanceMap.set(key, {
            memberName: rawName,
            totalShare: 0,
            paid: 0,
            remaining: 0,
          });
        }

        const entry = balanceMap.get(key);
        entry.totalShare += amt;

        if (share.isPaid) {
          collected += amt;
          entry.paid += amt;
        } else {
          pending += amt;
          entry.remaining += amt;
        }
      }
    }

    return {
      totalShared: shared,
      totalCollected: collected,
      totalPending: pending,
      memberBalances: Array.from(balanceMap.values()),
    };
  }, [expenses]);

  function handleExportCsv() {
    const rows = [
      [
        "Expense ID",
        "Title",
        "Category",
        "Date",
        "Bill Total",
        "Bill Status",
        "Member",
        "Share Amount",
        "Paid",
        "Payment Method",
      ],
    ];

    for (const exp of expenses) {
      for (const share of exp.shares || []) {
        rows.push([
          exp.id,
          `"${String(exp.title).replace(/"/g, '""')}"`,
          exp.category,
          exp.date,
          Number(exp.totalAmount || 0).toFixed(2),
          exp.status,
          `"${String(share.memberName).replace(/"/g, '""')}"`,
          Number(share.amount || 0).toFixed(2),
          share.isPaid ? "Yes" : "No",
          share.isPaid ? share.paymentMethod || "Cash" : "",
        ]);
      }
    }

    const csvContent = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.setAttribute(
      "download",
      `fairsplit-expenses-${new Date().toISOString().slice(0, 10)}.csv`
    );

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  if (!token) {
    return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
  }

  if (isAdmin) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto space-y-8">
          <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white">
                FairSplit
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Administrator Portal
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Signed in as {user?.username || user?.email}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="text-xs px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                Profile
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="text-xs px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
              >
                Log Out
              </button>
            </div>
          </header>

          <AdminApplications token={token} />

          {profileOpen && (
            <Profile
              token={token}
              user={user}
              onClose={() => setProfileOpen(false)}
              onUserUpdated={handleUserUpdated}
            />
          )}
        </div>
      </div>
    );
  }

  if (isBusinessOwner) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto space-y-8">
          <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white">
                FairSplit
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                Business Owner Portal
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Signed in as {user?.username || user?.email}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <NotificationBell
                notifications={notifications}
                onMarkRead={handleMarkNotificationRead}
                showInvitations={false}
              />

              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="text-xs px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                Profile
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="text-xs px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
              >
                Log Out
              </button>
            </div>
          </header>

          <nav className="flex gap-2 border-b border-slate-800 overflow-x-auto">
            <button
              type="button"
              onClick={() => setView("business-orders")}
              className={`pb-3 px-4 text-sm border-b-2 whitespace-nowrap transition ${
                view === "business-orders"
                  ? "border-indigo-500 text-white"
                  : "border-transparent text-slate-400 hover:text-white"
              }`}
            >
              Business Orders
            </button>

            <button
              type="button"
              onClick={() => setView("marketplace")}
              className={`pb-3 px-4 text-sm border-b-2 whitespace-nowrap transition ${
                view === "marketplace"
                  ? "border-indigo-500 text-white"
                  : "border-transparent text-slate-400 hover:text-white"
              }`}
            >
              Marketplace
            </button>
          </nav>

          {view === "business-orders" && (
            <BusinessOrders token={token} />
          )}

          {view === "marketplace" && (
            <Marketplace
              token={token}
              onAddToAmbagan={handleAddListingToAmbagan}
            />
          )}

          {profileOpen && (
            <Profile
              token={token}
              user={user}
              onClose={() => setProfileOpen(false)}
              onUserUpdated={handleUserUpdated}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="relative z-40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              FairSplit
            </h1>

            <p className="text-sm text-slate-400 mt-1">
              Signed in as{" "}
              <strong className="text-slate-200">
                {user?.username || user?.name}
              </strong>
              {user?.username && (
                <span className="text-indigo-400">
                  {" "}(@{user.username})
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <NotificationBell
              notifications={notifications}
              onMarkRead={handleMarkNotificationRead}
              invitations={invitations}
              onRespondInvitation={handleRespondToInvitation}
              showInvitations={true}
            />

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="text-xs px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              Profile
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="text-xs px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
            >
              Log Out
            </button>
          </div>
        </header>

        <nav className="flex gap-2 border-b border-slate-800 overflow-x-auto">
          {USER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`pb-3 px-3 text-sm border-b-2 transition cursor-pointer whitespace-nowrap ${
                view === tab.id
                  ? "border-indigo-500 text-white"
                  : "border-transparent text-slate-400 hover:text-white"
              }`}
            >
              {tab.label}

              {tab.id === "friends" && incomingRequests.length > 0 && (
                <span className="ml-2 text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full">
                  {incomingRequests.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        {view === "completed-payments" && (
          <CompletedPayments token={token} />
        )}

        {view === "overview" && (
          <>
            <SummaryCards
              totalShared={totalShared}
              totalCollected={totalCollected}
              totalPending={totalPending}
            />

            <BalancesSection memberBalances={memberBalances} />
          </>
        )}

        {view === "bills" && (
          <>
            <ExpenseForm
              rentalStartDate={rentalStartDate}
              setRentalStartDate={setRentalStartDate}
              rentalEndDate={rentalEndDate}
              setRentalEndDate={setRentalEndDate}
              editingId={editingId}
              friends={friends}
              title={title}
              setTitle={setTitle}
              category={category}
              setCategory={setCategory}
              date={date}
              setDate={setDate}
              totalAmount={totalAmount}
              onTotalAmountChange={handleTotalAmountChange}
              splitMode={splitMode}
              onSplitModeChange={handleSplitModeChange}
              members={members}
              onAddMember={handleAddMember}
              onRemoveMember={handleRemoveMember}
              onMemberChange={handleMemberChange}
              formError={formError}
              submitting={submitting}
              onSubmit={handleSubmit}
              onCancelEdit={resetForm}
              selectedListing={selectedListing}
            />

            <ExpensesList
              expenses={activeExpenses}
              loading={loading}
              error={error}
              search={search}
              setSearch={setSearch}
              categoryFilter={categoryFilter}
              setCategoryFilter={setCategoryFilter}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              currentUserId={user?.id}
              onExportCsv={handleExportCsv}
              onPayShare={handlePayShare}
              onEditExpense={startEdit}
              onDeleteExpense={handleDelete}
            />
          </>
        )}

        {view === "friends" && (
          <>
            <FriendRequests
              requests={incomingRequests}
              onRespond={handleRespondToRequest}
            />

            <FriendsSection
              token={token}
              friends={friends}
              onFriendsChange={() => {
                loadFriends();
                loadNotifications();
                loadIncomingRequests();
              }}
              onPickFriend={(friend) => {
                handleAddMember(
                  friend.username || friend.name || "",
                  friend.friendUserId
                );
                setView("bills");
              }}
            />
          </>
        )}

        {view === "marketplace" && (
          <Marketplace
            token={token}
            onAddToAmbagan={handleAddListingToAmbagan}
          />
        )}

        {profileOpen && (
          <Profile
            token={token}
            user={user}
            onClose={() => setProfileOpen(false)}
            onUserUpdated={handleUserUpdated}
          />
        )}
      </div>
    </div>
  );
}
