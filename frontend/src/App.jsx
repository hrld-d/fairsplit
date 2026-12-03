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

const APP_BG = "min-h-screen bg-[#0B0F0E] text-slate-100";
const CONTAINER = "max-w-6xl mx-auto space-y-8";
const BORDER = "border-[#252D29]";
const CARD = "bg-[#141A18] border border-[#252D29] rounded-xl";
const BUTTON = "text-xs px-4 py-2 rounded-lg transition";
const PRIMARY = `${BUTTON} bg-[#10B981] hover:bg-[#0EA371] text-[#07130F] font-semibold`;
const SECONDARY = `${BUTTON} bg-[#141A18] hover:bg-[#1C2521] text-slate-300 border border-[#252D29]`;
const ACTIVE_NAV = "border-emerald-500 text-emerald-400";
const INACTIVE_NAV = "border-transparent text-slate-400 hover:text-white";

function getClearedIds(userId) {
  try {
    return JSON.parse(
      sessionStorage.getItem(`fairsplit_cleared_${userId}`) || "[]"
    );
  } catch {
    return [];
  }
}

function normalizeFriendLookup(value) {
  return String(value || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();
}

function findMatchingFriend(rawValue, friendsList) {
  const needle = normalizeFriendLookup(rawValue);
  if (!needle) return null;

  return (
    friendsList.find((f) => normalizeFriendLookup(f.username) === needle) ||
    friendsList.find((f) => normalizeFriendLookup(f.name) === needle) ||
    null
  );
}

export default function App() {
  const [token, setToken] = useState(
    () => sessionStorage.getItem("fairsplit_token") || ""
  );

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("fairsplit_user") || "null");
    } catch {
      return null;
    }
  });

  const [view, setView] = useState(() => {
    try {
      const savedUser = JSON.parse(
        sessionStorage.getItem("fairsplit_user") || "null"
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

  const [clearedExpenseIds, setClearedExpenseIds] = useState(
    () => getClearedIds(user?.id)
  );

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [defaultPaymentMethod] = useState("GCash");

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

  function handleAuthSuccess({ token: nextToken, user: nextUser, loginPortal }) {
    sessionStorage.setItem("fairsplit_token", nextToken);
    sessionStorage.setItem("fairsplit_user", JSON.stringify(nextUser));

    setToken(nextToken);
    setUser(nextUser);
    setClearedExpenseIds(getClearedIds(nextUser?.id));

    if (nextUser?.role === "admin") setView("admin");
    else if (nextUser?.role === "business_owner" || loginPortal === "business_owner") {
      setView("business-orders");
    } else setView("overview");
  }

  function handleLogout() {
    sessionStorage.removeItem("fairsplit_token");
    sessionStorage.removeItem("fairsplit_user");

    setToken("");
    setUser(null);
    setProfileOpen(false);
    setFriends([]);
    setNotifications([]);
    setIncomingRequests([]);
    setInvitations([]);
    setExpenses([]);
    setMembers([]);
    setClearedExpenseIds([]);
    setSelectedListing(null);
    setRentalStartDate("");
    setRentalEndDate("");
    setView("overview");
    setError("");
    setFormError("");
  }

  function handleUserUpdated(updatedUser) {
    sessionStorage.setItem("fairsplit_user", JSON.stringify(updatedUser));
    setUser(updatedUser);
  }

  async function loadFriends() {
    if (!token || isAdmin || isBusinessOwner) return;
    try {
      setFriends(await getFriends(token));
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }

  async function loadNotifications() {
    if (!token || isAdmin) return;
    try {
      setNotifications(await getNotifications(token));
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }

  async function loadIncomingRequests() {
    if (!token || isAdmin || isBusinessOwner) return;
    try {
      setIncomingRequests(await getIncomingRequests(token));
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }

  async function loadIncomingInvitations() {
    if (!token || isAdmin || isBusinessOwner) return;
    try {
      setInvitations(await getIncomingInvitations(token));
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }

  async function loadExpenses(silent = false) {
    if (!token || isAdmin || isBusinessOwner) return;
    if (!silent) setLoading(true);
    setError("");

    try {
      setExpenses(await getExpenses(token, {
        search,
        category: categoryFilter,
        status: statusFilter,
      }));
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

  async function handleRespondToInvitation(id, action) {
    try {
      if (action === "accept") await acceptExpenseInvitation(token, id);
      else if (action === "reject") await rejectExpenseInvitation(token, id);
      else return;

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

  async function handleClearDashboard() {
    const confirmed = window.confirm(
      "Clear your dashboard totals and member balances?\n\nYour expenses, shares, payment history, and Marketplace records will NOT be deleted."
    );

    if (!confirmed) return;

    try {
      const allExpenses = await getExpenses(token, {
        search: "",
        category: "All",
        status: "All",
      });

      const ids = [
        ...new Set([
          ...clearedExpenseIds.map(String),
          ...allExpenses.map((expense) => String(expense.id)),
        ]),
      ];

      sessionStorage.setItem(
        `fairsplit_cleared_${user.id}`,
        JSON.stringify(ids)
      );

      setClearedExpenseIds(ids);
    } catch (err) {
      setError(err.message || "Could not clear dashboard.");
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

  function applyEqualSplit(total, list) {
    const amount = Number(total);
    if (!amount || amount <= 0 || !list.length) {
      return list.map((member) => ({ ...member, amount: "" }));
    }

    const base = Number((amount / list.length).toFixed(2));
    const remainder = Number((amount - base * list.length).toFixed(2));

    return list.map((member, index) => ({
      ...member,
      amount: (base + (index === 0 ? remainder : 0)).toFixed(2),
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

  function handleAddMember(name = "", userId = null) {
    if (!friends.length) {
      setFormError(
        "You must add a friend before adding members to a shared bill."
      );
      return;
    }

    setFormError("");
    const matchedFriend = userId
      ? friends.find((f) => String(f.friendUserId) === String(userId))
      : findMatchingFriend(name, friends);

    const updated = [
      ...members,
      {
        memberName: matchedFriend
          ? matchedFriend.username || matchedFriend.name || name
          : name,
        memberUserId: matchedFriend ? matchedFriend.friendUserId : null,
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
    const updated = members.filter((_, i) => i !== index);
    setMembers(
      splitMode === "equal"
        ? applyEqualSplit(totalAmount, updated)
        : updated
    );
  }

  function handleMemberChange(index, field, value) {
    if (index === 0 && ["memberName", "memberUserId"].includes(field)) return;

    setFormError("");

    const updated = members.map((member, i) => {
      if (i !== index) return member;

      if (field === "memberUserId") {
        const friend = friends.find(
          (f) => String(f.friendUserId) === String(value)
        );

        return {
          ...member,
          memberUserId: friend?.friendUserId || null,
          memberName: friend
            ? friend.username || friend.name || ""
            : member.memberName,
        };
      }

      if (field === "memberName") {
        const matchedFriend = findMatchingFriend(value, friends);

        return {
          ...member,
          memberName: value,
          memberUserId: matchedFriend ? matchedFriend.friendUserId : null,
        };
      }

      return { ...member, [field]: value };
    });

    if (field === "amount") setSplitMode("custom");
    setMembers(updated);
  }

  function createInitialMembers() {
    const list = [{
      memberName: user?.username || user?.name || "You",
      memberUserId: user?.id || null,
      amount: "",
      isPaid: false,
      paymentMethod: defaultPaymentMethod,
    }];

    if (friends.length) {
      const friend = friends[0];
      list.push({
        memberName: friend.username || friend.name || "",
        memberUserId: friend.friendUserId || null,
        amount: "",
        isPaid: false,
        paymentMethod: defaultPaymentMethod,
      });
    }

    return list;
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
    setMembers(expense.shares.map((share) => ({
      id: share.id,
      memberUserId: share.memberUserId || null,
      memberName: share.memberName,
      amount: String(share.amount),
      isPaid: Boolean(share.isPaid),
      paymentMethod: share.paymentMethod || defaultPaymentMethod,
      paidAt: share.paidAt || null,
    })));
    setFormError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    if (!members.length) {
      setFormError("Add at least one member to this ambagan.");
      return;
    }

    const hasInvalidMember = members.some(
      (member, index) => index !== 0 && !member.memberUserId
    );

    if (hasInvalidMember) {
      setFormError(
        "You can only add members who are already in your friends list."
      );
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
      rentalStartDate: selectedListing?.listing_type === "rental"
        ? rentalStartDate : null,
      rentalEndDate: selectedListing?.listing_type === "rental"
        ? rentalEndDate : null,
      shares: members.map((member, index) => ({
        id: member.id,
        memberUserId: index === 0
          ? Number(user?.id)
          : member.memberUserId &&
            Number(member.memberUserId) !== Number(user?.id)
            ? Number(member.memberUserId) : null,
        memberName: String(member.memberName || "").trim() ||
          (index === 0 ? user?.username || user?.name || "You" : ""),
        amount: Number(member.amount),
        isPaid: Boolean(member.isPaid),
        paymentMethod: member.paymentMethod || defaultPaymentMethod,
        paidAt: member.paidAt || null,
      })),
    };

    try {
      await saveExpense(token, payload, editingId);
      resetForm();
      await Promise.all([loadExpenses(), loadNotifications()]);
    } catch (err) {
      setFormError(err.message || "Could not save expense.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePayShare(expenseId, shareId) {
    try {
      const checkout = await createTestCheckout(token, expenseId, shareId);
      const confirmed = window.confirm(
        `TEST CHECKOUT\n\nAmount: ₱${Number(checkout.amount).toFixed(2)}\n\nThis is a simulated payment. No real money will be charged.\n\nContinue?`
      );

      if (!confirmed) return;

      await completeTestCheckout(token, checkout.paymentId);
      await loadExpenses();
      setError("");
      window.alert("Test payment successful! Your share is now marked as Paid.");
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
    () => expenses.filter(
      (exp) => String(exp.status || "").toLowerCase() !== "settled"
    ),
    [expenses]
  );

  const visibleExpenses = useMemo(() => {
    const baseList =
      String(statusFilter).toLowerCase() === "settled"
        ? expenses
        : activeExpenses;

    const query = String(search || "").trim().toLowerCase();

    return baseList.filter((exp) => {
      const matchesSearch =
        !query || String(exp.title || "").toLowerCase().includes(query);

      const matchesCategory =
        categoryFilter === "All" ||
        String(exp.category || "").trim().toLowerCase() ===
          String(categoryFilter).trim().toLowerCase();

      const matchesStatus =
        statusFilter === "All" ||
        String(exp.status || "").trim().toLowerCase() ===
          String(statusFilter).trim().toLowerCase();

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [expenses, activeExpenses, search, categoryFilter, statusFilter]);

  const dashboardExpenses = useMemo(
    () => expenses.filter(
      (exp) => !clearedExpenseIds.includes(String(exp.id))
    ),
    [expenses, clearedExpenseIds]
  );

  const { totalShared, totalCollected, totalPending, memberBalances } = useMemo(() => {
    let shared = 0;
    let collected = 0;
    let pending = 0;
    const balanceMap = new Map();

    for (const exp of dashboardExpenses) {
      shared += Number(exp.totalAmount || 0);

      for (const share of exp.shares || []) {
        const name = (share.memberName || "Unnamed").trim();
        const key = name.toLowerCase();
        const amount = Number(share.amount || 0);

        if (!balanceMap.has(key)) {
          balanceMap.set(key, {
            memberName: name,
            totalShare: 0,
            paid: 0,
            remaining: 0,
          });
        }

        const entry = balanceMap.get(key);
        entry.totalShare += amount;

        if (share.isPaid) {
          collected += amount;
          entry.paid += amount;
        } else {
          pending += amount;
          entry.remaining += amount;
        }
      }
    }

    return {
      totalShared: shared,
      totalCollected: collected,
      totalPending: pending,
      memberBalances: Array.from(balanceMap.values()),
    };
  }, [dashboardExpenses]);

  function handleExportCsv() {
    const rows = [[
      "Expense ID", "Title", "Category", "Date", "Bill Total",
      "Bill Status", "Member", "Share Amount", "Paid", "Payment Method",
    ]];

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

    const blob = new Blob(
      [rows.map((row) => row.join(",")).join("\n")],
      { type: "text/csv;charset=utf-8;" }
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `fairsplit-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  if (!token) return <AuthScreen onAuthSuccess={handleAuthSuccess} />;

  if (isAdmin) {
    return (
      <div className={`${APP_BG} py-8 px-4 sm:px-6`}>
        <div className="max-w-5xl mx-auto space-y-8">
          <header className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b ${BORDER} pb-5`}>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white">FairSplit</h1>
              <p className="text-sm text-slate-400 mt-1">Administrator Portal</p>
              <p className="text-xs text-slate-500 mt-1">
                Signed in as {user?.username || user?.email}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setProfileOpen(true)} className={PRIMARY}>
                Profile
              </button>
              <button onClick={handleLogout} className={SECONDARY}>
                Log Out
              </button>
            </div>
          </header>

          <AdminApplications token={token} />

          {profileOpen && (
            <Profile token={token} user={user} onClose={() => setProfileOpen(false)} onUserUpdated={handleUserUpdated} />
          )}
        </div>
      </div>
    );
  }

  if (isBusinessOwner) {
    return (
      <div className={`${APP_BG} py-8 px-4 sm:px-6`}>
        <div className={CONTAINER}>
          <header className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b ${BORDER} pb-5`}>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-white">FairSplit</h1>
              <p className="text-sm text-slate-400 mt-1">Business Owner Portal</p>
              <p className="text-xs text-slate-500 mt-1">
                Signed in as {user?.username || user?.email}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <NotificationBell notifications={notifications} onMarkRead={handleMarkNotificationRead} showInvitations={false} />
              <button onClick={() => setProfileOpen(true)} className={PRIMARY}>Profile</button>
              <button onClick={handleLogout} className={SECONDARY}>Log Out</button>
            </div>
          </header>

          <nav className={`flex gap-2 border-b ${BORDER} overflow-x-auto`}>
            {[
              ["business-orders", "Business Orders"],
              ["marketplace", "Marketplace"],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setView(id)}
                className={`pb-3 px-4 text-sm border-b-2 whitespace-nowrap transition ${
                  view === id ? ACTIVE_NAV : INACTIVE_NAV
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {view === "business-orders" && <BusinessOrders token={token} />}
          {view === "marketplace" && (
            <Marketplace token={token} user={user} onAddToAmbagan={handleAddListingToAmbagan} />
          )}

          {profileOpen && (
            <Profile token={token} user={user} onClose={() => setProfileOpen(false)} onUserUpdated={handleUserUpdated} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`${APP_BG} py-8 px-4 sm:px-6`}>
      <div className={CONTAINER}>
        <header className={`relative z-40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b ${BORDER} pb-5`}>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white">FairSplit</h1>
            <p className="text-sm text-slate-400 mt-1">
              Signed in as <strong className="text-slate-200">{user?.username || user?.name}</strong>
              {user?.username && <span className="text-emerald-400"> (@{user.username})</span>}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <NotificationBell notifications={notifications} onMarkRead={handleMarkNotificationRead} invitations={invitations} onRespondInvitation={handleRespondToInvitation} showInvitations={true} />
            <button onClick={() => setProfileOpen(true)} className={PRIMARY}>Profile</button>
            <button onClick={handleLogout} className={SECONDARY}>Log Out</button>
          </div>
        </header>

        <nav className={`flex gap-2 border-b ${BORDER} overflow-x-auto`}>
          {USER_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setView(tab.id)}
              className={`pb-3 px-3 text-sm border-b-2 transition whitespace-nowrap ${
                view === tab.id ? ACTIVE_NAV : INACTIVE_NAV
              }`}
            >
              {tab.label}
              {tab.id === "friends" && incomingRequests.length > 0 && (
                <span className="ml-2 text-xs bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded">
                  {incomingRequests.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        {view === "completed-payments" && <CompletedPayments token={token} />}

        {view === "overview" && (
          <>
            <SummaryCards
              totalShared={totalShared}
              totalCollected={totalCollected}
              totalPending={totalPending}
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClearDashboard}
                className="text-sm px-4 py-2 rounded-lg border border-rose-900/60 bg-rose-950/30 text-rose-400 hover:bg-rose-950/60 transition"
              >
                Clear Dashboard
              </button>
            </div>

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
              expenses={visibleExpenses}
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
            <FriendRequests requests={incomingRequests} onRespond={handleRespondToRequest} />
            <FriendsSection
              token={token}
              friends={friends}
              onFriendsChange={() => {
                loadFriends();
                loadNotifications();
                loadIncomingRequests();
              }}
              onPickFriend={(friend) => {
                handleAddMember(friend.username || friend.name || "", friend.friendUserId);
                setView("bills");
              }}
            />
          </>
        )}

        {view === "marketplace" && (
          <Marketplace token={token} user={user} onAddToAmbagan={handleAddListingToAmbagan} />
        )}

        {profileOpen && (
          <Profile token={token} user={user} onClose={() => setProfileOpen(false)} onUserUpdated={handleUserUpdated} />
        )}

        {error && (
          <p className="text-sm text-rose-400">{error}</p>
        )}
      </div>
    </div>
  );
}