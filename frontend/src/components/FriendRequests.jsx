
export default function FriendRequests({ requests, onRespond }) {
  if (requests.length === 0) return null;

  return (
    <section className="rounded-xl bg-[#141A18] border border-[#252D29] p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Friend Requests
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Manage your incoming requests
          </p>
        </div>

        <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1.5 rounded-lg">
          {requests.length} pending
        </span>
      </div>

      <div className="space-y-2">
        {requests.map((r) => (
          <div
            key={r.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg bg-[#0B0F0E] border border-[#252D29] p-4 transition hover:border-[#34443C]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 font-semibold">
                {(r.name || r.username || "U").charAt(0).toUpperCase()}
              </div>

              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">
                  {r.name || r.username}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  @{r.username} sent you a friend request
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onRespond(r.id, "accept")}
                className="flex-1 sm:flex-none text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg transition cursor-pointer"
              >
                Accept
              </button>

              <button
                type="button"
                onClick={() => onRespond(r.id, "reject")}
                className="flex-1 sm:flex-none text-xs bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 px-4 py-2 rounded-lg transition cursor-pointer"
              >
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
