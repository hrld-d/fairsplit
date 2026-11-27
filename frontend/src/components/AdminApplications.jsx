
import { useEffect, useState } from "react";

export default function AdminApplications({ token }) {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState(null);

  async function loadApplications() {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        "http://localhost:5000/api/admin/business-applications/pending",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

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

    if (!window.confirm(`Are you sure you want to ${action} this application?`)) {
      return;
    }

    setProcessingId(id);
    setError("");

    try {
      const res = await fetch(
        `http://localhost:5000/api/admin/business-applications/${id}/review`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );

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
    <section className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">
            Business Applications
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Review business owner registration requests.
          </p>
        </div>

        <button
          onClick={loadApplications}
          className="text-xs px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-500/10 border border-rose-500/30 p-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading applications...</p>
      ) : applications.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center">
          <p className="text-white font-medium">No pending applications</p>
          <p className="text-sm text-slate-400 mt-1">
            New business applications will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <div
              key={app.id}
              className="rounded-xl border border-slate-800 bg-slate-900 p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:justify-between gap-2">
                <div>
                  <h3 className="text-lg font-semibold text-white">
                    {app.business_name}
                  </h3>
                  <p className="text-sm text-indigo-400">
                    @{app.username}
                  </p>
                </div>

                <span className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-full px-3 py-1 h-fit">
                  Pending Review
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-slate-500">Business Type</p>
                  <p className="text-slate-200 capitalize">
                    {app.business_type}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Email</p>
                  <p className="text-slate-200">{app.email}</p>
                </div>
                <div>
                  <p className="text-slate-500">Contact Number</p>
                  <p className="text-slate-200">{app.contact_number}</p>
                </div>
                <div>
                  <p className="text-slate-500">Business Address</p>
                  <p className="text-slate-200">{app.business_address}</p>
                </div>
              </div>

              {app.description && (
                <div>
                  <p className="text-slate-500 text-sm">Description</p>
                  <p className="text-sm text-slate-300 mt-1">
                    {app.description}
                  </p>
                </div>
              )}

              <div className="flex gap-2 pt-2 border-t border-slate-800">
                <button
                  disabled={processingId === app.id}
                  onClick={() => reviewApplication(app.id, "approved")}
                  className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2 text-sm font-medium text-white"
                >
                  Approve
                </button>

                <button
                  disabled={processingId === app.id}
                  onClick={() => reviewApplication(app.id, "rejected")}
                  className="flex-1 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 py-2 text-sm font-medium text-white"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
