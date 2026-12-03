
import { useState } from "react";
import { addFriendByUsername, removeFriend } from "../services/api";
import { EXPENSES_API } from "../config/constants";

const API_ORIGIN = new URL(
  EXPENSES_API.replace("/expenses", "")
).origin;

export default function FriendsSection({
  token,
  friends = [],
  onFriendsChange,
  onPickFriend,
}) {
  const [friendUsername, setFriendUsername] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [removingId, setRemovingId] = useState(null);

  function getProfilePicture(path) {
    if (!path) return "";

    if (path.startsWith("http://") || path.startsWith("https://")) {
      return path;
    }

    return `${API_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
  }

  async function handleAddFriend(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    const cleanUsername = friendUsername.trim().toLowerCase().replace(/^@/, "");

    if (!cleanUsername) {
      setError("Please enter a username.");
      return;
    }

    try {
      const result = await addFriendByUsername(token, cleanUsername);
      setFriendUsername("");
      setSuccess(
        result?.message || `Friend request sent to @${cleanUsername}.`
      );
      await onFriendsChange();
    } catch (err) {
      console.error("add friend failed:", err);
      setError(err.message || "Could not send friend request.");
    }
  }

  async function handleDeleteFriend(friendId) {
    setError("");
    setSuccess("");
    setRemovingId(friendId);

    try {
      await removeFriend(token, friendId);
      await onFriendsChange();
      setSuccess("Friend removed successfully.");
    } catch (err) {
      setError(err.message || "Failed to remove friend.");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Friends List</h2>
          <p className="text-xs text-slate-400">
            {friends.length} {friends.length === 1 ? "friend" : "friends"}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
          {success}
        </div>
      )}

      <form
        onSubmit={handleAddFriend}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <input
          type="text"
          placeholder="Enter friend's username (e.g., alex_123)"
          value={friendUsername}
          onChange={(e) => setFriendUsername(e.target.value)}
          className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
        />

        <button
          type="submit"
          className="cursor-pointer rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          + Add Friend
        </button>
      </form>

      {friends.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {friends.map((f) => (
            <div
              key={f.id}
              className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950 p-3 transition hover:border-indigo-500/50"
            >
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-indigo-500/20 text-lg font-bold text-indigo-300">
                {(f.name || f.username || "U").charAt(0).toUpperCase()}

                {f.profilePicture && (
                  <img
                    src={getProfilePicture(f.profilePicture)}
                    alt={f.name || "Friend"}
                    className="absolute inset-0 h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {f.name || f.username}
                </p>
                <p className="truncate text-xs text-slate-400">
                  @{f.username}
                </p>

                <button
                  type="button"
                  onClick={() => onPickFriend(f)}
                  className="mt-1 text-xs font-medium text-indigo-400 hover:text-indigo-300"
                >
                  + Add to Split
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleDeleteFriend(f.id)}
                disabled={removingId === f.id}
                className="shrink-0 rounded-lg px-2 py-2 text-lg text-slate-500 hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-50"
                title="Remove friend"
              >
                {removingId === f.id ? "..." : "×"}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-700 px-4 py-10 text-center">
          <div className="mb-2 text-3xl">👥</div>
          <p className="text-sm font-medium text-slate-300">
            No friends yet
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Add friends using their username to see them here.
          </p>
        </div>
      )}
    </section>
  );
}
