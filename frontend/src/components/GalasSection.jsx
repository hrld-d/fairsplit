import { useState } from "react";
import { formatCurrency } from "../config/constants";

export default function GalasSection({
  galas,
  friends,
  expenses,
  onCreate,
  onDelete,
  onAddBill,
}) {
  const [name, setName] = useState("");
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function toggleFriend(userId) {
    setSelected((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Give your gala a name.");
    if (selected.length === 0) return setError("Pick at least one friend.");

    setSaving(true);
    try {
      await onCreate(name.trim(), selected);
      setName("");
      setSelected([]);
    } catch (err) {
      setError(err.message || "Could not create gala.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
        <h2 className="text-lg font-semibold text-white">Create a Gala</h2>

        {error && (
          <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 px-4 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-3">
          <input
            type="text"
            placeholder="e.g., Baguio Trip"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
          />

          {friends.length === 0 ? (
            <p className="text-sm text-slate-400">
              Add some friends first (Friends tab), then you can invite them to a gala.
            </p>
          ) : (
            <div>
              <p className="text-xs text-slate-400 mb-2">Who's coming?</p>
              <div className="flex flex-wrap gap-2">
                {friends.map((f) => {
                  const on = selected.includes(f.friendUserId);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => toggleFriend(f.friendUserId)}
                      className={`text-xs px-3 py-1.5 rounded-full border cursor-pointer ${
                        on
                          ? "bg-indigo-600 border-indigo-500 text-white"
                          : "bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      {on ? "✓ " : "+ "}
                      {f.name} (@{f.username})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-5 py-2 text-sm font-medium text-white cursor-pointer"
            >
              {saving ? "Creating..." : "Create Gala"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
        <h2 className="text-lg font-semibold text-white">Your Galas</h2>

        {galas.length === 0 ? (
          <p className="text-sm text-slate-400">No galas yet.</p>
        ) : (
          <div className="space-y-4">
            {galas.map((g) => {
              const bills = expenses.filter((e) => e.galaId === g.id);
              const total = bills.reduce((sum, e) => sum + Number(e.totalAmount || 0), 0);

              return (
                <div
                  key={g.id}
                  className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-white">🎉 {g.name}</h3>
                        {!g.isOwner && (
                          <span className="text-xs px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300">
                            Organized by @{g.ownerUsername}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {g.members.length + 1} people • {bills.length} bill
                        {bills.length === 1 ? "" : "s"} • ₱{formatCurrency(total)}
                      </p>
                    </div>

                    {g.isOwner && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onAddBill(g)}
                          className="text-xs px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                        >
                          + Add bill
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(g.id)}
                          className="text-xs px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-200">
                      @{g.ownerUsername} (organizer)
                    </span>
                    {g.members.map((m) => (
                      <span
                        key={m.userId}
                        className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300"
                      >
                        @{m.username}
                      </span>
                    ))}
                  </div>

                  {bills.length > 0 && (
                    <div className="divide-y divide-slate-800 border-t border-slate-800">
                      {bills.map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between py-2 text-xs"
                        >
                          <span className="text-slate-200">
                            {b.title}{" "}
                            <span className="text-slate-500">• {b.category}</span>
                          </span>
                          <span className="flex items-center gap-2">
                            <span className="text-slate-200">
                              ₱{formatCurrency(b.totalAmount)}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full ${
                                b.status === "Settled"
                                  ? "bg-emerald-500/15 text-emerald-400"
                                  : "bg-amber-500/15 text-amber-400"
                              }`}
                            >
                              {b.status}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}