export default function FriendRequests({ requests, onRespond }) {
  if (requests.length === 0) return null;

  return (
    <section className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-white">Friend Requests</h2>
        <span className="text-xs bg-indigo-500/20 text-indigo-300 px-2 py-1 rounded-full">
          {requests.length} pending
        </span>
      </div>

      {requests.map((r) => (
        <div
          key={r.id}
          className="flex items-center justify-between gap-3 rounded-xl bg-slate-950 border border-slate-800 p-3"
        >
          <div>
            <p className="text-sm font-medium text-white">{r.name || r.username}</p>
            <p className="text-xs text-slate-400">@{r.username} sent you a friend request</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onRespond(r.id, "accept")}
              className="text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-2 rounded-lg cursor-pointer"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => onRespond(r.id, "reject")}
              className="text-xs bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 px-3 py-2 rounded-lg cursor-pointer"
            >
              Reject
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}