import { useEffect, useMemo, useState } from "react";
import { createListing, deleteListing, getListings } from "../services/api";
import { formatCurrency } from "../config/constants";

const FILTERS = [
  "All",
  "Resort",
  "Hotel",
  "Restaurant",
  "Activity",
  "Product",
  "Rental",
  "Other",
];

const INITIAL_FORM = {
  title: "",
  description: "",
  listingType: "resort",
  price: "",
  location: "",
  imageUrl: "",
  externalUrl: "",
};

const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://fairsplit-production-279ea377.up.railway.app"
)
  .replace(/\/api\/expenses\/?$/, "")
  .replace(/\/+$/, "");

export default function Marketplace({ token, user: userProp, onAddToAmbagan }) {
  const [listings, setListings] = useState([]);
  const [myListings, setMyListings] = useState([]);
  const [application, setApplication] = useState(null);
  const [user] = useState(() => {
    if (userProp) return userProp;
    try {
      return (
        JSON.parse(sessionStorage.getItem("fairsplit_user") || "null") ||
        JSON.parse(localStorage.getItem("fairsplit_user") || "null")
      );
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState("browse");
  const [selectedListing, setSelectedListing] = useState(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [success, setSuccess] = useState("");

  const isBusinessOwner = user?.role === "business_owner";
  const isAdmin = user?.role === "admin";
  const isApproved =
    isBusinessOwner &&
    (application?.status === "approved" ||
      user?.businessStatus === "approved" ||
      user?.business_status === "approved");
  const isPending = application?.status === "pending";
  const isRejected = application?.status === "rejected";

  async function loadListings() {
    try {
      setLoading(true);
      setError("");
      const data = await getListings(token);
      setListings(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Failed to load marketplace.");
    } finally {
      setLoading(false);
    }
  }

  async function loadApplication() {
    if (!isBusinessOwner || !token) return;
    try {
      const res = await fetch(`${API_URL}/api/business-applications/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setApplication(null);
        return;
      }
      setApplication(data);
    } catch {
      setApplication(null);
    }
  }

  async function loadMyListings() {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/listings/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to load your listings.");
      setMyListings(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Failed to load your listings.");
    }
  }

  async function loadMarketplace() {
    await Promise.all([loadListings(), loadApplication()]);
  }

  useEffect(() => {
    loadMarketplace();
  }, [token, isBusinessOwner]);

  useEffect(() => {
    if (isApproved) loadMyListings();
  }, [isApproved, token]);

  function handleFormChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const result = await createListing(token, {
        ...form,
        price: Number(form.price),
      });

      setForm(INITIAL_FORM);
      setShowForm(false);
      setSuccess(result.message || "Listing created successfully.");
      await Promise.all([loadListings(), loadMyListings()]);
    } catch (err) {
      setError(err.message || "Failed to create listing.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteListing(listing) {
    const confirmed = window.confirm(
      `Delete "${listing.title}"? This action cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingId(listing.id);
    setError("");
    setSuccess("");

    try {
      const result = await deleteListing(token, listing.id);
      if (selectedListing?.id === listing.id) {
        setSelectedListing(null);
      }
      setSuccess(result.message || "Listing deleted successfully.");
      await Promise.all([loadListings(), loadMyListings()]);
    } catch (err) {
      setError(err.message || "Failed to delete listing.");
    } finally {
      setDeletingId(null);
    }
  }

  const filteredListings = useMemo(() => {
    return listings.filter((listing) => {
      const matchesCategory =
        category === "All" || listing.listing_type === category.toLowerCase();
      const query = search.toLowerCase();
      const matchesSearch =
        listing.title?.toLowerCase().includes(query) ||
        listing.description?.toLowerCase().includes(query) ||
        listing.location?.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [listings, search, category]);

  function renderListings(items, { allowDelete = false } = {}) {
    if (items.length === 0) {
      return (
        <div className="text-center py-16 bg-[#141A18] border border-[#252D29] rounded-xl">
          <h3 className="text-lg font-semibold text-white">No listings found</h3>
          <p className="text-sm text-gray-500 mt-2">
            Try another search or check back later.
          </p>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((listing) => {
          const isDeleting = deletingId === listing.id;

          return (
            <article
              key={listing.id}
              className="bg-[#141A18] border border-[#252D29] rounded-xl overflow-hidden hover:border-emerald-500/50 transition-colors"
            >
              {listing.image_url ? (
                <img
                  src={listing.image_url}
                  alt={listing.title}
                  className="w-full h-48 object-cover bg-[#0B0F0E]"
                />
              ) : (
                <div className="w-full h-48 bg-[#0B0F0E] flex items-center justify-center text-gray-500 text-sm">
                  No image available
                </div>
              )}

              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-white">{listing.title}</h3>
                  <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-md capitalize shrink-0">
                    {listing.listing_type}
                  </span>
                </div>

                <p className="text-sm text-gray-400 line-clamp-2">
                  {listing.description || "No description available."}
                </p>

                {listing.location && (
                  <p className="text-xs text-gray-500">{listing.location}</p>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-[#252D29] gap-2">
                  <div>
                    <p className="text-xs text-gray-500">Price</p>
                    <p className="font-semibold text-white">
                      ₱{formatCurrency(listing.price)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {allowDelete && (
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleDeleteListing(listing)}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-rose-950/50 hover:bg-rose-900/60 border border-rose-800/60 text-rose-300 disabled:opacity-50 transition-colors"
                      >
                        {isDeleting ? "Deleting..." : "Delete"}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedListing(listing)}
                      className="text-sm text-emerald-400 hover:text-emerald-300 font-medium transition-colors"
                    >
                      View details →
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  if (selectedListing) {
    return (
      <section className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedListing(null)}
          className="text-sm text-emerald-400 hover:text-emerald-300 transition-colors"
        >
          ← Back to Marketplace
        </button>

        <div className="w-full max-w-6xl mx-auto bg-[#141A18] border border-[#252D29] rounded-xl overflow-hidden">
          {selectedListing.image_url ? (
            <img
              src={selectedListing.image_url}
              alt={selectedListing.title}
              className="w-full max-h-[650px] min-h-[350px] sm:min-h-[450px] object-contain bg-[#0B0F0E]"
            />
          ) : (
            <div className="w-full h-64 sm:h-80 bg-[#0B0F0E] flex items-center justify-center text-gray-500 text-sm">
              No image available
            </div>
          )}

          <div className="p-5 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <span className="text-xs text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-md capitalize">
                  {selectedListing.listing_type}
                </span>

                <h2 className="text-2xl sm:text-3xl font-bold text-white mt-3">
                  {selectedListing.title}
                </h2>

                {selectedListing.location && (
                  <p className="text-sm text-gray-400 mt-2">
                    <span className="mr-1">📍</span>
                    {selectedListing.location}
                  </p>
                )}
              </div>

              <div className="bg-[#0B0F0E] border border-[#252D29] rounded-lg p-4 min-w-40">
                <p className="text-xs text-gray-500">Listed Price</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">
                  ₱{formatCurrency(selectedListing.price)}
                </p>
              </div>
            </div>

            <div className="border-t border-[#252D29] pt-5">
              <h3 className="text-lg font-semibold text-white">
                About this listing
              </h3>
              <p className="text-sm text-gray-300 leading-7 mt-2 whitespace-pre-wrap">
                {selectedListing.description || "No description available."}
              </p>
            </div>

            {selectedListing.external_url && (
              <div className="border-t border-[#252D29] pt-5">
                <h3 className="text-sm font-semibold text-white">
                  Website or Booking Link
                </h3>
                <a
                  href={selectedListing.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-sm text-emerald-400 hover:text-emerald-300 mt-2 break-all"
                >
                  Visit business website ↗
                </a>
              </div>
            )}

            {!isBusinessOwner && !isAdmin && (
              <div className="border-t border-[#252D29] pt-5">
                <p className="text-sm text-gray-400 mb-4">
                  Want to visit or purchase this with your friends? Start an
                  ambagan and split the cost.
                </p>
                <button
                  type="button"
                  onClick={() => onAddToAmbagan(selectedListing)}
                  className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-[#0B0F0E] font-semibold px-6 py-3 rounded-lg transition-colors"
                >
                  Add to Ambagan
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Marketplace</h2>
        <p className="text-sm text-gray-400 mt-1">
          Discover places, activities, and products to share with friends.
        </p>
      </div>

      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 text-sm text-emerald-300">
          {success}
        </div>
      )}

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-lg p-4 text-sm text-rose-300">
          {error}
        </div>
      )}

      {isPending && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-5">
          <h3 className="font-semibold text-amber-300">Application Pending</h3>
          <p className="text-sm text-gray-300 mt-2">
            Your business registration is waiting for admin approval. You can
            browse the marketplace while waiting.
          </p>
        </div>
      )}

      {isRejected && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-5">
          <h3 className="font-semibold text-rose-300">Application Rejected</h3>
          <p className="text-sm text-gray-300 mt-2">
            Your business application was not approved. Please contact the
            administrator for more information.
          </p>
        </div>
      )}

      {isApproved && (
        <div className="flex flex-wrap gap-2 border-b border-[#252D29] pb-4">
          <button
            onClick={() => {
              setActiveTab("browse");
              setShowForm(false);
            }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "browse"
                ? "bg-emerald-500 text-[#0B0F0E]"
                : "bg-[#141A18] border border-[#252D29] text-gray-400 hover:text-white"
            }`}
          >
            Browse Marketplace
          </button>

          <button
            onClick={() => {
              setActiveTab("my-listings");
              setShowForm(false);
            }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              activeTab === "my-listings"
                ? "bg-emerald-500 text-[#0B0F0E]"
                : "bg-[#141A18] border border-[#252D29] text-gray-400 hover:text-white"
            }`}
          >
            My Listings
          </button>

          <button
            onClick={() => {
              setActiveTab("browse");
              setShowForm(!showForm);
              setError("");
              setSuccess("");
            }}
            className="px-4 py-2 rounded-lg text-sm font-medium bg-[#1C2521] border border-[#303B35] text-emerald-400 hover:bg-[#252D29] transition-colors"
          >
            {showForm ? "Cancel" : "+ Add Listing"}
          </button>
        </div>
      )}

      {showForm && isApproved && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#141A18] border border-[#252D29] rounded-xl p-5 space-y-4"
        >
          <h3 className="text-lg font-semibold text-white">Create a Listing</h3>

          <div>
            <label className="block text-sm text-gray-300 mb-2">
              Listing Title
            </label>
            <input
              name="title"
              value={form.title}
              onChange={handleFormChange}
              required
              maxLength={150}
              placeholder="Example: Beach Resort Package"
              className="w-full bg-[#0B0F0E] border border-[#303B35] rounded-lg px-3 py-2.5 text-white placeholder:text-gray-600 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-2">
              Description
            </label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleFormChange}
              rows="3"
              placeholder="Describe the listing..."
              className="w-full bg-[#0B0F0E] border border-[#303B35] rounded-lg px-3 py-2.5 text-white placeholder:text-gray-600 outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Category
              </label>
              <select
                name="listingType"
                value={form.listingType}
                onChange={handleFormChange}
                className="w-full bg-[#0B0F0E] border border-[#303B35] rounded-lg px-3 py-2.5 text-white outline-none focus:border-emerald-500"
              >
                {FILTERS.filter((item) => item !== "All").map((item) => (
                  <option key={item} value={item.toLowerCase()}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Price (₱)
              </label>
              <input
                name="price"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={handleFormChange}
                required
                placeholder="0.00"
                className="w-full bg-[#0B0F0E] border border-[#303B35] rounded-lg px-3 py-2.5 text-white placeholder:text-gray-600 outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-2">Location</label>
            <input
              name="location"
              value={form.location}
              onChange={handleFormChange}
              placeholder="Example: Batangas, Philippines"
              className="w-full bg-[#0B0F0E] border border-[#303B35] rounded-lg px-3 py-2.5 text-white placeholder:text-gray-600 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-2">Image URL</label>
            <input
              name="imageUrl"
              type="url"
              value={form.imageUrl}
              onChange={handleFormChange}
              placeholder="https://example.com/image.jpg"
              className="w-full bg-[#0B0F0E] border border-[#303B35] rounded-lg px-3 py-2.5 text-white placeholder:text-gray-600 outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-2">
              External Website or Booking Link
            </label>
            <input
              name="externalUrl"
              type="url"
              value={form.externalUrl}
              onChange={handleFormChange}
              placeholder="https://example.com"
              className="w-full bg-[#0B0F0E] border border-[#303B35] rounded-lg px-3 py-2.5 text-white placeholder:text-gray-600 outline-none focus:border-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#0B0F0E] font-semibold py-3 rounded-lg transition-colors"
          >
            {submitting ? "Submitting..." : "Publish Listing"}
          </button>
        </form>
      )}

      {activeTab === "browse" && (
        <>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search listings or locations..."
              className="flex-1 bg-[#141A18] border border-[#303B35] rounded-lg px-4 py-3 text-sm text-white placeholder:text-gray-600 outline-none focus:border-emerald-500"
            />

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="bg-[#141A18] border border-[#303B35] rounded-lg px-4 py-3 text-sm text-white outline-none focus:border-emerald-500"
            >
              {FILTERS.map((filter) => (
                <option key={filter} value={filter}>
                  {filter}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="text-center text-gray-400 py-10">
              Loading marketplace...
            </p>
          ) : (
            renderListings(filteredListings)
          )}
        </>
      )}

      {activeTab === "my-listings" && isApproved && (
        <>
          <div>
            <h3 className="text-lg font-semibold text-white">My Listings</h3>
            <p className="text-sm text-gray-400 mt-1">
              Manage and view the listings published by your business.
            </p>
          </div>
          {renderListings(myListings, { allowDelete: true })}
        </>
      )}
    </section>
  );
}