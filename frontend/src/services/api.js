
import {
  AUTH_API,
  EXPENSES_API,
  FRIENDS_API,
  FRIEND_REQUESTS_API,
  NOTIFICATIONS_API,
  LISTINGS_API,
  PAYMENT_ACCOUNTS_API,
} from "../config/constants";

const PAYMENTS_API = `${EXPENSES_API.replace("/expenses", "")}/payments`;

function authHeaders(token, extra = {}) {
  return {
    ...extra,
    Authorization: `Bearer ${token}`,
  };
}

export async function loginUser({ email, password }) {
  const res = await fetch(`${AUTH_API}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Login failed.");
  return data;
}

export async function registerUser({
  username,
  email,
  password,
  accountType,
  businessName,
  businessType,
  businessAddress,
  contactNumber,
  description,
}) {
  const res = await fetch(`${AUTH_API}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username,
      email,
      password,
      accountType,
      businessName,
      businessType,
      businessAddress,
      contactNumber,
      description,
    }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Registration failed.");
  return data;
}

export async function getFriends(token) {
  const res = await fetch(FRIENDS_API, { headers: authHeaders(token) });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.message || "Failed to load friends.");
    err.status = res.status;
    throw err;
  }
  return Array.isArray(data) ? data : [];
}

export async function addFriendByUsername(token, username) {
  const res = await fetch(FRIENDS_API, {
    method: "POST",
    headers: authHeaders(token, { "Content-Type": "application/json" }),
    body: JSON.stringify({ username }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Could not add friend.");
  return data;
}

export async function removeFriend(token, friendId) {
  const res = await fetch(`${FRIENDS_API}/${friendId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to remove friend.");
  return data;
}

export async function getExpenses(token, { search, category, status }) {
  const params = new URLSearchParams({ search, category, status });
  const res = await fetch(`${EXPENSES_API}?${params.toString()}`, {
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.message || "Failed to load expenses.");
    err.status = res.status;
    throw err;
  }
  return Array.isArray(data) ? data : [];
}

export async function saveExpense(token, payload, editingId = null) {
  const url = editingId ? `${EXPENSES_API}/${editingId}` : EXPENSES_API;
  const method = editingId ? "PUT" : "POST";
  const res = await fetch(url, {
    method,
    headers: authHeaders(token, { "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Could not save expense.");
  return data;
}

export async function createTestCheckout(token, expenseId, shareId) {
  const res = await fetch(`${PAYMENTS_API}/test/checkout`, {
    method: "POST",
    headers: authHeaders(token, { "Content-Type": "application/json" }),
    body: JSON.stringify({ expenseId, shareId }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || "Failed to start checkout.");
  }

  return data;
}

export async function completeTestCheckout(token, paymentId) {
  const res = await fetch(`${PAYMENTS_API}/test/${paymentId}/complete`, {
    method: "POST",
    headers: authHeaders(token),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || "Test payment failed.");
  }

  return data;
}

export async function deleteExpenseById(token, expenseId) {
  const res = await fetch(`${EXPENSES_API}/${expenseId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Failed to delete expense.");
  return data;
}

export async function getIncomingRequests(token) {
  const res = await fetch(`${FRIEND_REQUESTS_API}/incoming`, {
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.message || "Failed to load requests.");
    err.status = res.status;
    throw err;
  }
  return Array.isArray(data) ? data : [];
}

export async function respondToFriendRequest(token, requestId, action) {
  const res = await fetch(`${FRIEND_REQUESTS_API}/${requestId}/${action}`, {
    method: "PATCH",
    headers: authHeaders(token),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || `Could not ${action} request.`);
  return data;
}

export async function getNotifications(token) {
  const res = await fetch(NOTIFICATIONS_API, { headers: authHeaders(token) });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.message || "Failed to load notifications.");
    err.status = res.status;
    throw err;
  }
  return Array.isArray(data) ? data : [];
}

export async function markNotificationRead(token, id) {
  const res = await fetch(`${NOTIFICATIONS_API}/${id}/read`, {
    method: "PATCH",
    headers: authHeaders(token),
  });
  if (!res.ok) throw new Error("Failed to mark notification as read.");
}

export async function getListings(token) {
  const res = await fetch(LISTINGS_API, {
    headers: authHeaders(token),
  });

  const data = await res.json();

  if (!res.ok) {
    const err = new Error(data.message || "Failed to load listings.");
    err.status = res.status;
    throw err;
  }

  return Array.isArray(data) ? data : [];
}

export async function getMyListings(token) {
  const res = await fetch(`${LISTINGS_API}/my`, {
    headers: authHeaders(token),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || "Failed to load your listings.");
  }

  return Array.isArray(data) ? data : [];
}

export async function createListing(token, listing) {
  const res = await fetch(LISTINGS_API, {
    method: "POST",
    headers: authHeaders(token, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify(listing),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || "Failed to create listing.");
  }

  return data;
}

export async function getPendingListings(token) {
  const res = await fetch(
    `${LISTINGS_API.replace("/listings", "")}/admin/listings/pending`,
    {
      headers: authHeaders(token),
    }
  );

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || "Failed to load pending listings.");
  }

  return Array.isArray(data) ? data : [];
}

export async function moderateListing(token, listingId, status) {
  const res = await fetch(
    `${LISTINGS_API.replace("/listings", "")}/admin/listings/${listingId}/moderate`,
    {
      method: "PATCH",
      headers: authHeaders(token, {
        "Content-Type": "application/json",
      }),
      body: JSON.stringify({ status }),
    }
  );

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || "Failed to moderate listing.");
  }

  return data;
}

export async function getPaymentAccounts(token) {
  const res = await fetch(PAYMENT_ACCOUNTS_API, {
    headers: authHeaders(token),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || "Failed to load payment accounts.");
  }

  return Array.isArray(data) ? data : [];
}

export async function addPaymentAccount(token, account) {
  const res = await fetch(PAYMENT_ACCOUNTS_API, {
    method: "POST",
    headers: authHeaders(token, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify(account),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || "Failed to add payment account.");
  }

  return data;
}

export async function deletePaymentAccount(token, accountId) {
  const res = await fetch(`${PAYMENT_ACCOUNTS_API}/${accountId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || "Failed to delete payment account.");
  }

  return data;
}
