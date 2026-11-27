
import { useEffect, useMemo, useState } from "react";
import AuthScreen from "./components/AuthScreen";
import BalancesSection from "./components/BalancesSection";
import DashboardTabs from "./components/DashboardTabs";
import ExpenseForm from "./components/ExpenseForm";
import ExpensesList from "./components/ExpensesList";
import FriendRequests from "./components/FriendRequests";
import FriendsSection from "./components/FriendsSection";
import NotificationBell from "./components/NotificationBell";
import SummaryCards from "./components/SummaryCards";
import Marketplace from "./components/Marketplace";
import AdminApplications from "./components/AdminApplications";
import { PAYMENT_METHODS } from "./config/constants";
import PaymentAccounts from "./components/PaymentAccounts";
import {
  deleteExpenseById,
  getExpenses,
  getFriends,
  getIncomingRequests,
  getNotifications,
  markNotificationRead,
  respondToFriendRequest,
  saveExpense,
} from "./services/api";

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

  const [view, setView] = useState("overview");
  const [friends, setFriends] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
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
  const [submitting, setSubmitting] = useState(false);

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
    } else if (loginPortal === "business_owner") {
      setView("marketplace");
    } else {
      setView("overview");
    }
  }

  function handleLogout() {
    localStorage.removeItem("fairsplit_token");
    localStorage.removeItem("fairsplit_user");

    setToken("");
    setUser(null);
    setFriends([]);
    setNotifications([]);
    setIncomingRequests([]);
    setExpenses([]);
    setMembers([]);
    setSelectedListing(null);
    setView("overview");
    setError("");
    setFormError("");
  }

  async function loadFriends() {
    if (!token || user?.role === "admin") return;

    try {
      const list = await getFriends(token);
      setFriends(list);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }

  async function loadNotifications() {
    if (!token || user?.role === "admin") return;

    try {
      const list = await getNotifications(token);
      setNotifications(list);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }

  async function loadIncomingRequests() {
    if (!token || user?.role === "admin") return;

    try {
      const list = await getIncomingRequests(token);
      setIncomingRequests(list);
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

  async function loadExpenses(silent = false) {
    if (!token || user?.role === "admin") return;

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
    if (token && user?.role !== "admin") {
      loadFriends();
      loadNotifications();
      loadIncomingRequests();
    }
  }, [token, user?.role]);

  useEffect(() => {
    if (token && user?.role !== "admin") {
      loadExpenses();
    }
  }, [token, user?.role, search, categoryFilter, statusFilter]);

  useEffect(() => {
    if (!token || user?.role === "admin") return;

    const timer = setInterval(() => {
      loadNotifications();
      loadIncomingRequests();
      loadExpenses(true);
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
        ...(field === "memberName" ? { memberUserId: null } : {}),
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
    const amount = Number(listing.price || 0);
    const initialMembers = createInitialMembers();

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

    setSubmitting(true);

    const payload = {
      title,
      category,
      date,
      totalAmount: Number(totalAmount),
      listingId: selectedListing?.id || null,
      shares: members.map((m) => ({
        id: m.id,
        memberUserId: m.memberUserId || null,
        memberName: m.memberName,
        amount: Number(m.amount),
        isPaid: Boolean(m.isPaid),
        paymentMethod: m.paymentMethod || defaultPaymentMethod,
        paidAt: m.paidAt || null,
      })),
    };

    try {
      await saveExpense(token, payload, editingId);
      resetForm();
      await loadExpenses();
    } catch (err) {
      setFormError(err.message || "Could not save expense.");
    } finally {
      setSubmitting(false);
    }
  }


  async function handleDelete(expenseId) {
    try {
      await deleteExpenseById(token, expenseId);

      if (editingId === expenseId) resetForm();

      await loadExpenses();
    } catch (err) {
      setError(err.message || "Failed to delete expense.");
    }
  }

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
      if (exp.isOwner === false) continue;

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

  if (user?.role === "admin") {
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

            <button
              type="button"
              onClick={handleLogout}
              className="text-xs px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
            >
              Log Out
            </button>
          </header>

          <AdminApplications token={token} />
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
              {user?.username ? (
                <span className="text-indigo-400">
                  {" "}(@{user.username})
                </span>
              ) : null}
            </p>

            {user?.role === "business_owner" && (
              <p className="text-xs text-emerald-400 mt-1">
                Business Owner Account
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <label className="text-xs text-slate-400 flex items-center gap-1.5 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-lg">
              <span>Quick Pay Method:</span>

              <select
                value={defaultPaymentMethod}
                onChange={(e) => setDefaultPaymentMethod(e.target.value)}
                className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm} className="bg-slate-900">
                    {pm}
                  </option>
                ))}
              </select>
            </label>

            <NotificationBell
              notifications={notifications}
              onMarkRead={handleMarkNotificationRead}
            />

            <button
              type="button"
              onClick={handleLogout}
              className="text-xs px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
            >
              Log Out
            </button>
          </div>
        </header>

        <DashboardTabs
          view={view}
          onChange={setView}
          friendRequestCount={incomingRequests.length}
        />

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
              defaultPaymentMethod={defaultPaymentMethod}
              formError={formError}
              submitting={submitting}
              onSubmit={handleSubmit}
              onCancelEdit={resetForm}
              selectedListing={selectedListing}
            />

            <ExpensesList
              expenses={expenses}
              loading={loading}
              error={error}
              search={search}
              setSearch={setSearch}
              categoryFilter={categoryFilter}
              setCategoryFilter={setCategoryFilter}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              defaultPaymentMethod={defaultPaymentMethod}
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
        {view === "payment-accounts" && (
  <PaymentAccounts token={token} />
)}

        {view === "marketplace" && (
          <Marketplace
            token={token}
            onAddToAmbagan={handleAddListingToAmbagan}
          />
        )}
      </div>
    </div>
  );
}
