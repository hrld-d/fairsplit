
import { useState } from "react";

export default function NotificationBell({
  notifications = [],
  onMarkRead,
  invitations = [],
  onRespondInvitation,
  showInvitations = true,
}) {
  const [open, setOpen] = useState(false);
  const [respondingId, setRespondingId] = useState(null);

  const isRead = (n) => Boolean(n.is_read ?? n.isRead);
  const unreadCount = notifications.filter((n) => !isRead(n)).length;
  const totalCount =
    unreadCount + (showInvitations ? invitations.length : 0);

  function handleBellClick() {
    if (!open) {
      notifications
        .filter((n) => !isRead(n))
        .forEach((n) => onMarkRead?.(n.id));
    }

    setOpen((prev) => !prev);
  }

  async function handleResponse(invitationId, action) {
    if (!onRespondInvitation) return;

    try {
      setRespondingId(invitationId);
      await onRespondInvitation(invitationId, action);
    } finally {
      setRespondingId(null);
    }
  }

  return (
    <div className="relative z-50">
      <button
        type="button"
        onClick={handleBellClick}
        className="relative text-xs px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 cursor-pointer"
      >
        🔔
        {totalCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 text-[10px] bg-indigo-500 text-white rounded-full px-1.5 py-0.5">
            {totalCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-xl bg-slate-900 border border-slate-800 shadow-xl z-[100]">
          <div className="p-3 border-b border-slate-800">
            <h3 className="text-sm font-semibold text-white">
              Notifications
            </h3>
          </div>

          {showInvitations && (
            <div className="p-3 border-b border-slate-800">
              <h4 className="text-xs font-semibold text-indigo-400 mb-3">
                AMBAGAN INVITATIONS ({invitations.length})
              </h4>

              {invitations.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No pending ambagan invitations.
                </p>
              ) : (
                <div className="space-y-3">
                  {invitations.map((invitation) => (
                    <div
                      key={invitation.id}
                      className="rounded-lg border border-slate-700 bg-slate-800/60 p-3"
                    >
                      <p className="text-sm font-semibold text-white">
                        {invitation.expenseTitle}
                      </p>

                      <p className="text-xs text-slate-400 mt-1">
                        Invited by @{invitation.inviterUsername}
                      </p>

                      {invitation.listingTitle && (
                        <p className="text-xs text-slate-400 mt-1">
                          Marketplace: {invitation.listingTitle}
                        </p>
                      )}

                      <p className="text-sm text-indigo-300 mt-2">
                        Your share: ₱
                        {Number(invitation.amount || 0).toLocaleString(
                          "en-PH",
                          {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }
                        )}
                      </p>

                      <div className="flex gap-2 mt-3">
                        <button
                          type="button"
                          disabled={respondingId === invitation.id}
                          onClick={() =>
                            handleResponse(invitation.id, "accept")
                          }
                          className="flex-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold py-2"
                        >
                          {respondingId === invitation.id
                            ? "Please wait..."
                            : "Accept"}
                        </button>

                        <button
                          type="button"
                          disabled={respondingId === invitation.id}
                          onClick={() =>
                            handleResponse(invitation.id, "reject")
                          }
                          className="flex-1 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white text-xs font-semibold py-2"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <h4 className="text-xs font-semibold text-slate-400 px-3 pt-3">
              GENERAL NOTIFICATIONS
            </h4>

            {notifications.length === 0 ? (
              <p className="p-3 text-sm text-slate-500">
                No notifications yet.
              </p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 border-b border-slate-800 ${
                    !isRead(n) ? "bg-indigo-500/10" : ""
                  }`}
                >
                  <p className="text-sm text-slate-200">{n.message}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {new Date(
                      n.created_at || n.createdAt
                    ).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
