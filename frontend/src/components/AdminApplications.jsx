
import { useEffect, useState } from "react";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  "https://fairsplit-production-279ea377.up.railway.app";
const API = `${API_BASE}/api/admin/business-applications`;

export default function AdminApplications({ token }) {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState(null);

  async function loadApplications() {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(`${API}/pending`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to load applications.");
      }

      setApplications(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function reviewApplication(id, status) {
    const action = status === "approved" ? "approve" : "reject";

    if (
      !window.confirm(
        `Are you sure you want to ${action} this application?`
      )
    ) {
      return;
    }

    setProcessingId(id);
    setError("");

    try {
      const res = await fetch(`${API}/${id}/review`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to review application.");
      }

      await loadApplications();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessingId(null);
    }
  }

  useEffect(() => {
    loadApplications();
  }, [token]);

  return (
    <section className="space-y-6 text-slate-100">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold tracking-[1.5px] text-slate-500 mb-2">
            ADMINISTRATION
          </p>

          <h2 className="text-2xl font-bold tracking-tight text-white">
            Business Applications
          </h2>

          <p className="text-sm text-slate-400 mt-2">
            Review and manage business owner registration requests.
          </p>
        </div>

        <button
          onClick={loadApplications}
          disabled={loading}
          className="px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#07130F] text-sm font-bold transition-colors"
        >
          ↻ Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="bg-[#141A18] border border-[#252D29] rounded-lg px-4 py-3 min-w-[150px]">
          <p className="text-xs font-medium text-slate-500">
            Pending Applications
          </p>
          <p className="text-2xl font-bold text-white mt-1">
            {applications.length}
          </p>
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap justify-between items-center gap-3 rounded-lg bg-[#301B1B] border border-red-900/60 p-4 text-sm text-red-300">
          <span>{error}</span>

          <button
            onClick={loadApplications}
            className="font-bold text-red-300 hover:text-red-200"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-[#141A18] border border-[#252D29] rounded-lg p-10 text-center">
          <p className="text-sm text-slate-400">
            Loading applications...
          </p>
        </div>
      ) : applications.length === 0 ? (
        <div className="bg-[#141A18] border border-[#252D29] rounded-lg p-10 text-center">
          <div className="text-3xl mb-3 text-emerald-400">✓</div>

          <h3 className="text-white font-semibold">
            No Pending Applications
          </h3>

          <p className="text-sm text-slate-500 mt-2">
            New business applications will appear here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {applications.map((app) => {
            const isProcessing = processingId === app.id;

            return (
              <article
                key={app.id}
                className="bg-[#141A18] border border-[#252D29] rounded-lg p-5 space-y-5 min-w-0"
              >
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-white break-words">
                      {app.business_name}
                    </h3>

                    <p className="text-sm text-emerald-400 mt-1">
                      @{app.username}
                    </p>
                  </div>

                  <span className="text-[11px] font-bold text-amber-400 bg-[#292315] border border-amber-900/50 rounded-md px-3 py-1.5 w-fit whitespace-nowrap">
                    Pending Review
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 mb-1">
                      Business Type
                    </p>
                    <p className="text-sm text-slate-200 capitalize break-words">
                      {app.business_type}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 mb-1">
                      Email
                    </p>
                    <p className="text-sm text-slate-200 break-all">
                      {app.email}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 mb-1">
                      Contact Number
                    </p>
                    <p className="text-sm text-slate-200 break-words">
                      {app.contact_number}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 mb-1">
                      Business Address
                    </p>
                    <p className="text-sm text-slate-200 break-words">
                      {app.business_address}
                    </p>
                  </div>
                </div>

                {app.description && (
                  <div className="border-t border-[#252D29] pt-4">
                    <p className="text-xs font-semibold text-slate-500 mb-2">
                      Description
                    </p>

                    <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {app.description}
                    </p>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2 border-t border-[#252D29] pt-4">
                  <button
                    disabled={isProcessing}
                    onClick={() =>
                      reviewApplication(app.id, "approved")
                    }
                    className="flex-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 py-2.5 text-sm font-bold text-[#07130F] transition-colors"
                  >
                    {isProcessing ? "Processing..." : "Approve"}
                  </button>

                  <button
                    disabled={isProcessing}
                    onClick={() =>
                      reviewApplication(app.id, "rejected")
                    }
                    className="flex-1 rounded-lg bg-[#301B1B] hover:bg-[#452020] border border-red-900/50 disabled:opacity-50 py-2.5 text-sm font-bold text-red-400 transition-colors"
                  >
                    {isProcessing ? "Processing..." : "Reject"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
