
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
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  function selectPortal(value) {
    setPortal(value);
    setAuthMode("login");
    setError("");
    setSuccess("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const cleanUsername = username.trim().toLowerCase();

      if (authMode === "register") {
        await registerUser({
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
        setAuthMode("login");
        setSuccess(
          portal === "business_owner"
            ? "Application submitted successfully! Please log in once your account has been approved."
            : "Account created successfully! Please log in using your registered email and password."
        );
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

  const inputClass =
    "w-full rounded-lg bg-[#0B0F0E] border border-[#303A34] px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 transition-colors";

  const labelClass =
    "block text-xs font-medium text-slate-400 mb-1.5";

  if (!portal) {
    return (
      <div className="min-h-screen bg-[#0B0F0E] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-4xl space-y-10">
          <div className="text-center">
            <div className="inline-flex items-center justify-center rounded-xl bg-[#142C25] border border-emerald-900/50 h-14 w-14 mb-5">
              <span className="text-2xl font-black text-emerald-400">F</span>
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-white">
              FairSplit
            </h1>

            <p className="text-slate-400 mt-3">
              Shared expenses, made simple.
            </p>
          </div>

          <div>
            <h2 className="text-center text-sm font-semibold text-slate-300 mb-5">
              Choose your portal to continue
            </h2>

            <div className="grid gap-4 md:grid-cols-3">
              {PORTALS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectPortal(item.id)}
                  className="group text-left rounded-xl bg-[#141A18] border border-[#252D29] p-6 hover:border-emerald-700 hover:bg-[#18211C] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-[#202923] text-2xl mb-6">
                    {item.icon}
                  </div>

                  <h2 className="text-lg font-bold text-white group-hover:text-emerald-400 transition-colors">
                    {item.title}
                  </h2>

                  <p className="text-sm text-slate-400 mt-2 leading-relaxed min-h-[40px]">
                    {item.description}
                  </p>

                  <div className="mt-7 flex items-center justify-between text-sm font-semibold text-emerald-400">
                    Continue
                    <span className="group-hover:translate-x-1 transition-transform">
                      →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-slate-600">
            FairSplit · Shared expenses made simple
          </p>
        </div>
      </div>
    );
  }

  const selectedPortal = PORTALS.find((item) => item.id === portal);
  const canRegister = portal !== "admin";

  return (
    <div className="min-h-screen bg-[#0B0F0E] text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-[#141A18] border border-[#252D29] p-6 sm:p-7 space-y-6">
        <div>
          <button
            type="button"
            onClick={() => {
              setPortal("");
              setError("");
              setSuccess("");
            }}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300 mb-6 cursor-pointer transition-colors"
          >
            ← Change Portal
          </button>

          <div className="flex items-center gap-3 mb-5">
            <div className="flex items-center justify-center h-11 w-11 rounded-lg bg-[#142C25] border border-emerald-900/50">
              <span className="text-xl font-black text-emerald-400">F</span>
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                FairSplit
              </h1>

              <p className="text-xs text-slate-400">
                {selectedPortal?.icon} {selectedPortal?.title} Portal
              </p>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-white">
            {authMode === "register" ? "Create your account" : "Welcome back"}
          </h2>

          <p className="text-sm text-slate-400 mt-2">
            {authMode === "register"
              ? "Fill in your details to create your FairSplit account."
              : portal === "admin"
                ? "Sign in to access the administrator panel."
                : portal === "business_owner"
                  ? "Sign in to manage your business account."
                  : "Sign in to manage shared bills, friends, and payments."}
          </p>
        </div>

        {canRegister && (
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#0B0F0E] p-1 border border-[#252D29]">
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                setError("");
                setSuccess("");
              }}
              className={`py-2.5 text-xs font-bold rounded-md cursor-pointer transition-colors ${
                authMode === "login"
                  ? "bg-emerald-500 text-[#07130F]"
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
                setSuccess("");
              }}
              className={`py-2.5 text-xs font-bold rounded-md cursor-pointer transition-colors ${
                authMode === "register"
                  ? "bg-emerald-500 text-[#07130F]"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Register
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-[#301B1B] border border-red-900/60 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-lg bg-[#142C25] border border-emerald-900/60 px-4 py-3 text-sm text-emerald-300">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {authMode === "register" && (
            <>
              <div>
                <label className={labelClass}>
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
                  className={inputClass}
                />

                <p className="text-[11px] text-slate-500 mt-2">
                  3–30 characters: lowercase letters, numbers, or underscores.
                </p>
              </div>

              {portal === "business_owner" && (
                <div className="border border-[#303A34] rounded-lg p-4 space-y-4 bg-[#0F1512]">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Business Information
                    </h3>

                    <p className="text-xs text-slate-400 mt-1">
                      Submit your business details for admin approval.
                    </p>
                  </div>

                  <div>
                    <label className={labelClass}>Business Name</label>
                    <input
                      type="text"
                      placeholder="Your business name"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Business Type</label>
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className={inputClass}
                    >
                      <option value="resort">Resort</option>
                      <option value="hotel">Hotel</option>
                      <option value="restaurant">Restaurant</option>
                      <option value="activity">Activity / Attraction</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelClass}>Business Address</label>
                    <input
                      type="text"
                      placeholder="Complete business address"
                      value={businessAddress}
                      onChange={(e) => setBusinessAddress(e.target.value)}
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Contact Number</label>
                    <input
                      type="tel"
                      placeholder="e.g., 09123456789"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      required
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Business Description</label>
                    <textarea
                      placeholder="Tell us about your business"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={3}
                      className={`${inputClass} resize-y`}
                    />
                  </div>

                  <div className="rounded-md bg-[#292315] border border-amber-900/50 p-3">
                    <p className="text-xs text-amber-300 leading-relaxed">
                      Your application must be approved by an admin before you
                      can publish listings.
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          <div>
            <label className={labelClass}>Email</label>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Password</label>
            <input
              type="password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              className={inputClass}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed py-3 text-sm font-bold text-[#07130F] transition-colors"
          >
            {loading
              ? "Please wait..."
              : authMode === "register"
                ? "Create Account"
                : "Sign In"}
          </button>
        </form>

        {portal === "admin" && (
          <p className="text-xs text-center text-slate-500 border-t border-[#252D29] pt-4">
            Administrator accounts are created and managed privately.
          </p>
        )}

        <p className="text-center text-xs text-slate-600">
          FairSplit · Shared expenses made simple
        </p>
      </div>
    </div>
  );
}
