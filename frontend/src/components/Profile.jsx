
import { useEffect, useState } from "react";
import { EXPENSES_API } from "../config/constants";

const BASE_API = EXPENSES_API.replace("/expenses", "");
const API_ORIGIN = new URL(BASE_API).origin;

export default function Profile({ token, user, onClose, onUserUpdated }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedPicture, setSelectedPicture] = useState(null);
  const [picturePreview, setPicturePreview] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  async function request(url, options = {}) {
    const isFormData = options.body instanceof FormData;

    const response = await fetch(`${BASE_API}${url}`, {
      ...options,
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Something went wrong.");
    }

    return data;
  }

  useEffect(() => {
    async function loadProfile() {
      try {
        setLoading(true);
        setError("");

        const data = await request("/profile");

        setProfile({
          ...data,
          business: data.business || {},
        });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [token]);

  useEffect(() => {
    return () => {
      if (picturePreview) {
        URL.revokeObjectURL(picturePreview);
      }
    };
  }, [picturePreview]);

  function handleChange(field, value) {
    setProfile((prev) => ({
      ...prev,
      [field]: value,
    }));
  }

  function handleBusinessChange(field, value) {
    setProfile((prev) => ({
      ...prev,
      business: {
        ...prev.business,
        [field]: value,
      },
    }));
  }

  function handlePictureChange(e) {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image must not exceed 5MB.");
      e.target.value = "";
      return;
    }

    setError("");
    setSuccess("");
    setSelectedPicture(file);
    setPicturePreview(URL.createObjectURL(file));
  }

  function getPictureUrl(path) {
    if (!path) return "";

    if (path.startsWith("http://") || path.startsWith("https://")) {
      return path;
    }

    return `${API_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
  }

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!profile) return;

    try {
      setSaving(true);

      let profilePicture = profile.profilePicture || "";

      if (selectedPicture) {
        const formData = new FormData();
        formData.append("profilePicture", selectedPicture);

        const uploadData = await request("/profile/picture", {
          method: "POST",
          body: formData,
        });

        profilePicture =
          uploadData.profilePicture ||
          uploadData.user?.profilePicture ||
          profilePicture;
      }

      const payload = {
        name: profile.name,
        username: profile.username.trim().toLowerCase(),
        email: profile.email.trim(),
        contactNumber: profile.contactNumber || "",
        profilePicture,
      };

      if (user?.role === "business_owner") {
        payload.businessName = profile.business?.businessName || "";
        payload.businessType = profile.business?.businessType || "";
        payload.businessAddress = profile.business?.businessAddress || "";
        payload.businessContactNumber =
          profile.business?.contactNumber || "";
        payload.description = profile.business?.description || "";
      }

      const data = await request("/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      });

      const updatedUser = {
        ...user,
        ...data.user,
        profilePicture,
      };

      onUserUpdated(updatedUser);

      setProfile((prev) => ({
        ...prev,
        ...data.user,
        profilePicture,
      }));

      setSelectedPicture(null);
      setPicturePreview("");

      setSuccess(data.message || "Profile updated successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }

    try {
      setChangingPassword(true);

      const data = await request("/profile/password", {
        method: "PATCH",
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess(data.message || "Password changed successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setChangingPassword(false);
    }
  }

  const displayedPicture =
    picturePreview || getPictureUrl(profile?.profilePicture);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-white">My Profile</h2>
            <p className="mt-1 text-sm text-slate-400">
              Manage your account information
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            ✕
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
            {success}
          </div>
        )}

        {loading ? (
          <div className="py-10 text-center text-slate-300">
            Loading profile...
          </div>
        ) : profile ? (
          <>
            <form onSubmit={handleSave} className="space-y-5">
              <div className="flex flex-col items-center gap-3 border-b border-slate-800 pb-6">
                {displayedPicture ? (
                  <img
                    src={displayedPicture}
                    alt="Profile"
                    className="h-24 w-24 rounded-full border-2 border-slate-600 object-cover"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-indigo-500/20 text-3xl font-bold text-indigo-300">
                    {(profile.username || profile.name || "U")
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                )}

                <label className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">
                  Choose Profile Picture
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePictureChange}
                    className="hidden"
                  />
                </label>

                <p className="text-xs text-slate-500">
                  JPG, PNG, or WEBP. Maximum size: 5MB.
                </p>

                {selectedPicture && (
                  <p className="text-xs text-indigo-300">
                    Selected: {selectedPicture.name}
                  </p>
                )}

                <p className="text-sm text-slate-400">
                  {user?.role === "admin"
                    ? "Administrator Account"
                    : user?.role === "business_owner"
                      ? "Business Owner Account"
                      : "User Account"}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm text-slate-300">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={profile.name || ""}
                    onChange={(e) => handleChange("name", e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm text-slate-300">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={30}
                    value={profile.username || ""}
                    onChange={(e) =>
                      handleChange("username", e.target.value.toLowerCase())
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm text-slate-300">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={profile.email || ""}
                    onChange={(e) => handleChange("email", e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm text-slate-300">
                    Contact Number
                  </label>
                  <input
                    type="tel"
                    value={profile.contactNumber || ""}
                    onChange={(e) =>
                      handleChange("contactNumber", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {user?.role === "business_owner" && (
                <div className="space-y-4 border-t border-slate-800 pt-5">
                  <h3 className="text-lg font-semibold text-white">
                    Business Information
                  </h3>

                  <div>
                    <label className="mb-1 block text-sm text-slate-300">
                      Business Name
                    </label>
                    <input
                      type="text"
                      required
                      value={profile.business?.businessName || ""}
                      onChange={(e) =>
                        handleBusinessChange("businessName", e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm text-slate-300">
                      Business Type
                    </label>
                    <input
                      type="text"
                      required
                      value={profile.business?.businessType || ""}
                      onChange={(e) =>
                        handleBusinessChange("businessType", e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm text-slate-300">
                      Business Address
                    </label>
                    <input
                      type="text"
                      required
                      value={profile.business?.businessAddress || ""}
                      onChange={(e) =>
                        handleBusinessChange("businessAddress", e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm text-slate-300">
                      Business Contact Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={profile.business?.contactNumber || ""}
                      onChange={(e) =>
                        handleBusinessChange("contactNumber", e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm text-slate-300">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={profile.business?.description || ""}
                      onChange={(e) =>
                        handleBusinessChange("description", e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                    />
                  </div>

                  {profile.business?.status && (
                    <p className="text-xs text-slate-400">
                      Application status:{" "}
                      <span className="capitalize text-indigo-300">
                        {profile.business.status}
                      </span>
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Profile"}
              </button>
            </form>

            <form
              onSubmit={handleChangePassword}
              className="mt-8 space-y-4 border-t border-slate-800 pt-6"
            >
              <div>
                <h3 className="text-lg font-semibold text-white">
                  Change Password
                </h3>
                <p className="mt-1 text-sm text-slate-400">
                  Enter your current password to set a new one.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-sm text-slate-300">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm text-slate-300">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm text-slate-300">
                    Confirm New Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={changingPassword}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {changingPassword ? "Updating..." : "Change Password"}
              </button>
            </form>
          </>
        ) : (
          <div className="py-8 text-center text-slate-400">
            Unable to load profile information.
          </div>
        )}
      </div>
    </div>
  );
}
