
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
        className="relative text-xs px-3 py-2 rounded-lg bg-[#141A18] hover:bg-[#1C2521] text-gray-300 border border-[#252D29] transition-colors"
      >
        🔔
        {totalCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 text-[10px] bg-emerald-500 text-[#0B0F0E] font-bold rounded-full px-1.5 py-0.5">
            {totalCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[90vw] max-h-96 overflow-y-auto rounded-xl bg-[#141A18] border border-[#252D29] shadow-2xl z-[100]">
          <div className="p-3 border-b border-[#252D29]">
            <h3 className="text-sm font-semibold text-white">
              Notifications
            </h3>
          </div>

          {showInvitations && (
            <div className="p-3 border-b border-[#252D29]">
              <h4 className="text-xs font-semibold text-emerald-400 mb-3">
                AMBAGAN INVITATIONS ({invitations.length})
              </h4>

              {invitations.length === 0 ? (
                <p className="text-xs text-gray-500">
                  No pending ambagan invitations.
                </p>
              ) : (
                <div className="space-y-3">
                  {invitations.map((invitation) => (
                    <div
                      key={invitation.id}
                      className="rounded-lg border border-[#252D29] bg-[#0B0F0E] p-3"
                    >
                      <p className="text-sm font-semibold text-white">
                        {invitation.expenseTitle}
                      </p>

                      <p className="text-xs text-gray-400 mt-1">
                        Invited by @{invitation.inviterUsername}
                      </p>

                      {invitation.listingTitle && (
                        <p className="text-xs text-gray-400 mt-1">
                          Marketplace: {invitation.listingTitle}
                        </p>
                      )}

                      <p className="text-sm text-emerald-400 mt-2 font-medium">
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
                          className="flex-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#0B0F0E] text-xs font-semibold py-2 transition-colors"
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
                          className="flex-1 rounded-lg bg-[#252D29] hover:bg-[#303B35] disabled:opacity-50 text-gray-300 text-xs font-semibold py-2 transition-colors"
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
            <h4 className="text-xs font-semibold text-gray-400 px-3 pt-3">
              GENERAL NOTIFICATIONS
            </h4>

            {notifications.length === 0 ? (
              <p className="p-3 text-sm text-gray-500">
                No notifications yet.
              </p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 border-b border-[#252D29] ${
                    !isRead(n) ? "bg-emerald-500/5" : ""
                  }`}
                >
                  <p className="text-sm text-gray-200">{n.message}</p>
                  <p className="text-xs text-gray-500 mt-1">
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
