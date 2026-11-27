import { useState } from "react";

export default function NotificationBell({ notifications, onMarkRead }) {
  const [open, setOpen] = useState(false);

  const isRead = (n) => Boolean(n.is_read ?? n.isRead);
  const unreadCount = notifications.filter((n) => !isRead(n)).length;

  return (
    <div className="relative z-50">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative text-xs px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
      >
        🔔
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 text-[10px] bg-indigo-500 text-white rounded-full px-1.5 py-0.5">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-xl bg-slate-900 border border-slate-800 shadow-xl z-[100]">
          {notifications.length === 0 ? (
            <p className="p-4 text-sm text-slate-400">No notifications yet.</p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => !isRead(n) && onMarkRead(n.id)}
                className={`p-3 border-b border-slate-800 ${
                  !isRead(n) ? "bg-indigo-500/10 cursor-pointer hover:bg-indigo-500/20" : ""
                }`}
              >
                <p className="text-sm text-slate-200">{n.message}</p>
                <p className="text-xs text-slate-500 mt-1">
                  {new Date(n.created_at || n.createdAt).toLocaleString()}
                </p>
                {!isRead(n) && (
                  <span className="text-xs text-indigo-400 mt-1 inline-block">
                    Click to mark as read
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}