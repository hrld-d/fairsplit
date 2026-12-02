
import {
  AUTH_API,
  EXPENSES_API,
  FRIENDS_API,
  FRIEND_REQUESTS_API,
  NOTIFICATIONS_API,
  LISTINGS_API,
} from "../config/constants";

const BASE_API = EXPENSES_API.replace("/expenses", "");
const PAYMENT_ACCOUNTS_API = `${BASE_API}/payment-accounts`;
const PAYMENTS_API = `${BASE_API}/payments`;

function authHeaders(token, extra = {}) {
  return {
    ...extra,
    Authorization: `Bearer ${token}`,
  };
}

async function handleResponse(res, fallbackMessage) {
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || fallbackMessage);
  }

  return data;
}

export async function loginUser(credentials) {
  const res = await fetch(`${AUTH_API}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(credentials),
  });

  return handleResponse(res, "Login failed.");
}

export async function registerUser(userData) {
  const res = await fetch(`${AUTH_API}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(userData),
  });

  return handleResponse(res, "Registration failed.");
}

export async function getFriends(token) {
  const res = await fetch(FRIENDS_API, {
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to load friends.");
}

export async function addFriend(token, username) {
  const res = await fetch(FRIENDS_API, {
    method: "POST",
    headers: authHeaders(token, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify({ username }),
  });

  return handleResponse(res, "Failed to add friend.");
}

export async function deleteFriend(token, friendId) {
  const res = await fetch(`${FRIENDS_API}/${friendId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to remove friend.");
}

export async function getIncomingRequests(token) {
  const res = await fetch(`${FRIEND_REQUESTS_API}/incoming`, {
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to load friend requests.");
}

export async function respondToFriendRequest(token, requestId, action) {
  const res = await fetch(
    `${FRIEND_REQUESTS_API}/${requestId}/${action}`,
    {
      method: "PATCH",
      headers: authHeaders(token),
    }
  );

  return handleResponse(res, "Failed to respond to friend request.");
}

export async function getNotifications(token) {
  const res = await fetch(NOTIFICATIONS_API, {
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to load notifications.");
}

export async function markNotificationRead(token, notificationId) {
  const res = await fetch(
    `${NOTIFICATIONS_API}/${notificationId}/read`,
    {
      method: "PATCH",
      headers: authHeaders(token),
    }
  );

  return handleResponse(res, "Failed to update notification.");
}

export async function getExpenses(token) {
  const res = await fetch(EXPENSES_API, {
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to load expenses.");
}

export async function saveExpense(token, expense, expenseId = null) {
  const url = expenseId
    ? `${EXPENSES_API}/${expenseId}`
    : EXPENSES_API;

  const res = await fetch(url, {
    method: expenseId ? "PUT" : "POST",
    headers: authHeaders(token, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify(expense),
  });

  return handleResponse(res, "Failed to save expense.");
}

export async function deleteExpenseById(token, expenseId) {
  const res = await fetch(`${EXPENSES_API}/${expenseId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to delete expense.");
}

export async function getListings(token) {
  const res = await fetch(LISTINGS_API, {
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to load listings.");
}

export async function getMyListings(token) {
  const res = await fetch(`${LISTINGS_API}/my`, {
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to load your listings.");
}

export async function createListing(token, listing) {
  const res = await fetch(LISTINGS_API, {
    method: "POST",
    headers: authHeaders(token, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify(listing),
  });

  return handleResponse(res, "Failed to create listing.");
}

export async function getAdminListings(token) {
  const res = await fetch(`${LISTINGS_API}/admin`, {
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to load admin listings.");
}

export async function moderateListing(token, listingId, status) {
  const res = await fetch(
    `${LISTINGS_API}/${listingId}/moderate`,
    {
      method: "PATCH",
      headers: authHeaders(token, {
        "Content-Type": "application/json",
      }),
      body: JSON.stringify({ status }),
    }
  );

  return handleResponse(res, "Failed to update listing.");
}

export async function getPaymentAccounts(token) {
  const res = await fetch(PAYMENT_ACCOUNTS_API, {
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to load payment accounts.");
}

export async function addPaymentAccount(token, account) {
  const res = await fetch(PAYMENT_ACCOUNTS_API, {
    method: "POST",
    headers: authHeaders(token, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify(account),
  });

  return handleResponse(res, "Failed to add payment account.");
}

export async function deletePaymentAccount(token, accountId) {
  const res = await fetch(`${PAYMENT_ACCOUNTS_API}/${accountId}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to delete payment account.");
}

export async function createTestCheckout(token, expenseId, shareId) {
  const res = await fetch(`${PAYMENTS_API}/test/checkout`, {
    method: "POST",
    headers: authHeaders(token, {
      "Content-Type": "application/json",
    }),
    body: JSON.stringify({ expenseId, shareId }),
  });

  return handleResponse(res, "Failed to start test checkout.");
}

export async function completeTestCheckout(token, paymentId) {
  const res = await fetch(
    `${PAYMENTS_API}/test/${paymentId}/complete`,
    {
      method: "POST",
      headers: authHeaders(token),
    }
  );

  return handleResponse(res, "Test payment failed.");
}
export async function addFriendByUsername(token, username) {
  return handleResponse(
    await fetch(`${FRIENDS_API}`, {
      method: "POST",
      headers: {
        ...authHeaders(token),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username }),
    })
  );
}
export async function removeFriend(token, friendId) {
  return handleResponse(
    await fetch(`${FRIENDS_API}/${friendId}`, {
      method: "DELETE",
      headers: authHeaders(token),
    })
  );
}
export async function getCompletedPayments(token) {
  const res = await fetch(`${BASE_API}/completed-payments`, {
    headers: authHeaders(token),
  });

  return handleResponse(res, "Failed to load completed payments.");
}
