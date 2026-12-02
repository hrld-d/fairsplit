
import { useState } from "react";
import { addFriendByUsername, removeFriend } from "../services/api";

export default function FriendsSection({
  token,
  friends = [],
  onFriendsChange,
  onPickFriend,
}) {
  const [friendUsername, setFriendUsername] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
      setSuccess(result?.message || `Friend request sent to @${cleanUsername}.`);
      await onFriendsChange();
    } catch (err) {
      console.error("add friend failed:", err);
      setError(err.message || "Could not send friend request.");
    }
  }

  async function handleDeleteFriend(friendId) {
    setError("");
    setSuccess("");

    try {
      await removeFriend(token, friendId);
      await onFriendsChange();
    } catch (err) {
      setError(err.message || "Failed to remove friend.");
    }
  }

  return (
    <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-white">Friends List</h2>
        <span className="text-xs text-slate-400">
          Click a friend chip below to add them to your current bill split
        </span>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-4 py-2 text-xs text-rose-300">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-4 py-2 text-xs text-emerald-300">
          {success}
        </div>
      )}

      <form onSubmit={handleAddFriend} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          placeholder="Enter friend's username (e.g., alex_123)"
          value={friendUsername}
          onChange={(e) => setFriendUsername(e.target.value)}
          className="flex-1 rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
        />

        <button
          type="submit"
          className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-5 py-2 text-sm font-medium text-white cursor-pointer"
        >
          + Add Friend
        </button>
      </form>

      {friends.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {friends.map((f) => (
            <div
              key={f.id}
              className="inline-flex items-center gap-2 rounded-full bg-slate-950 border border-slate-800 px-3 py-1 text-xs"
            >
              <button
                type="button"
                onClick={() => onPickFriend(f)}
                className="text-slate-200 hover:text-indigo-400 font-medium cursor-pointer"
                title="Add to bill split"
              >
                + {f.name}{" "}
                <span className="text-slate-400 font-normal">
                  (@{f.username})
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleDeleteFriend(f.id)}
                className="text-slate-500 hover:text-rose-400 cursor-pointer"
                title="Remove friend"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
