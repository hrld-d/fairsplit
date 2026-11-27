
const BASE_API = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/expenses"
).replace(/\/api\/expenses\/?$/, "");

export const AUTH_API = `${BASE_API}/api/auth`;
export const FRIENDS_API = `${BASE_API}/api/friends`;
export const EXPENSES_API = `${BASE_API}/api/expenses`;
export const FRIEND_REQUESTS_API = `${BASE_API}/api/friend-requests`;
export const NOTIFICATIONS_API = `${BASE_API}/api/notifications`;
export const LISTINGS_API = `${BASE_API}/api/listings`;
export const PAYMENT_ACCOUNTS_API = `${BASE_API}/api/payment-accounts`;

export const CATEGORIES = ["Electricity", "Water", "Internet", "Food", "Trip", "Other"];
export const PAYMENT_METHODS = ["GCash", "Maya", "Bank Transfer", "Cash"];

export function formatCurrency(amount) {
  return Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
