import { useState } from "react";
import { loginUser, registerUser } from "../services/api";

const PORTALS = [
  {
    id: "user",
    title: "User",
    description: "Manage shared bills and create ambagan.",
    icon: "👤",
  },
  {
    id: "business_owner",
    title: "Business Owner",
    description: "Manage your business and marketplace listings.",
    icon: "🏢",
  },
  {
    id: "admin",
    title: "Administrator",
    description: "Manage applications and FairSplit.",
    icon: "🛡️",
  },
];

export default function AuthScreen({ onAuthSuccess }) {
  const [portal, setPortal] = useState("");
  const [authMode, setAuthMode] = useState("login");

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("resort");
  const [businessAddress, setBusinessAddress] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [description, setDescription] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function selectPortal(value) {
    setPortal(value);
    setAuthMode("login");
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const cleanUsername = username.trim().toLowerCase();

      if (authMode === "register") {
        const data = await registerUser({
          username: cleanUsername,
          email,
          password,
          accountType: portal,
          businessName,
          businessType,
          businessAddress,
          contactNumber,
          description,
        });

        setPassword("");
        onAuthSuccess({ ...data, loginPortal: portal });
        return;
      }

      const data = await loginUser({ email, password });
      const role = data.user?.role || "user";

      if (portal === "admin" && role !== "admin") {
        throw new Error("This account does not have administrator access.");
      }

      if (portal === "user" && role !== "user") {
        throw new Error("Please use the correct login portal for this account.");
      }

      if (
        portal === "business_owner" &&
        role !== "business_owner" &&
        role !== "user"
      ) {
        throw new Error("Please use the correct login portal for this account.");
      }

      setPassword("");
      onAuthSuccess({ ...data, loginPortal: portal });
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  if (!portal) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-3xl space-y-8">
          <div className="text-center">
            <h1 className="text-4xl font-bold tracking-tight text-white">
              FairSplit
            </h1>
            <p className="text-slate-400 mt-2">
              Choose your portal to continue.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {PORTALS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectPortal(item.id)}
                className="text-left rounded-2xl bg-slate-900 border border-slate-800 p-6 hover:border-indigo-500 hover:bg-slate-800/70 transition cursor-pointer"
              >
                <div className="text-3xl mb-5">{item.icon}</div>
                <h2 className="text-lg font-semibold text-white">
                  {item.title}
                </h2>
                <p className="text-sm text-slate-400 mt-2 leading-relaxed">
                  {item.description}
                </p>
                <div className="mt-6 text-sm text-indigo-400 font-medium">
                  Continue →
                </div>
              </button>
            ))}
          </div>

          <p className="text-center text-xs text-slate-500">
            FairSplit · Shared expenses made simple
          </p>
        </div>
      </div>
    );
  }

  const selectedPortal = PORTALS.find((item) => item.id === portal);
  const canRegister = portal !== "admin";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-6">
        <div>
          <button
            type="button"
            onClick={() => {
              setPortal("");
              setError("");
            }}
            className="text-xs text-indigo-400 hover:text-indigo-300 mb-5 cursor-pointer"
          >
            ← Change Portal
          </button>

          <h1 className="text-2xl font-bold tracking-tight text-white">
            FairSplit
          </h1>

          <p className="text-sm text-slate-400 mt-1">
            {selectedPortal?.icon} {selectedPortal?.title} Portal
          </p>

          <p className="text-sm text-slate-500 mt-2">
            {portal === "admin"
              ? "Sign in to access the administrator panel."
              : portal === "business_owner"
              ? "Sign in to manage your business account."
              : "Sign in to manage shared bills, friends, and payments."}
          </p>
        </div>

        {canRegister && (
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-950 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                setError("");
              }}
              className={`py-2 text-xs font-medium rounded-lg cursor-pointer ${
                authMode === "login"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Log In
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthMode("register");
                setError("");
              }}
              className={`py-2 text-xs font-medium rounded-lg cursor-pointer ${
                authMode === "register"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Register
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 text-sm text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {authMode === "register" && (
            <>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Unique Username
                </label>
                <input
                  type="text"
                  placeholder="e.g., felix_deloza"
                  value={username}
                  required
                  minLength={3}
                  maxLength={30}
                  onChange={(e) =>
                    setUsername(
                      e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "")
                    )
                  }
                  className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  3–30 characters: lowercase letters, numbers, or underscores.
                </p>
              </div>

              {portal === "business_owner" && (
                <div className="border border-slate-700 rounded-xl p-4 space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Business Information
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Submit your business details for admin approval.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Business Name
                    </label>
                    <input
                      type="text"
                      placeholder="Your business name"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      required
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Business Type
                    </label>
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                    >
                      <option value="resort">Resort</option>
                      <option value="hotel">Hotel</option>
                      <option value="restaurant">Restaurant</option>
                      <option value="activity">Activity / Attraction</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Business Address
                    </label>
                    <input
                      type="text"
                      placeholder="Complete business address"
                      value={businessAddress}
                      onChange={(e) => setBusinessAddress(e.target.value)}
                      required
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Contact Number
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g., 09123456789"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      required
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Business Description
                    </label>
                    <textarea
                      placeholder="Tell us about your business"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={3}
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <p className="text-xs text-amber-300">
                    Your application must be approved by an admin before you
                    can publish listings.
                  </p>
                </div>
              )}
            </>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Email
            </label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Password
            </label>
            <input
              type="password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 py-2.5 text-sm font-medium text-white cursor-pointer"
          >
            {loading
              ? "Please wait..."
              : authMode === "register"
              ? "Create Account"
              : "Sign In"}
          </button>
        </form>

        {portal === "admin" && (
          <p className="text-xs text-center text-slate-500">
            Administrator accounts are created and managed privately.
          </p>
        )}
      </div>
    </div>
  );
}