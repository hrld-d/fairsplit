import { useEffect, useMemo, useState } from "react";
import {
  createListing,
  getListings,
} from "../services/api";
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
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/expenses"
).replace(/\/api\/expenses\/?$/, "");

export default function Marketplace({ token, onAddToAmbagan }) {
  const [listings, setListings] = useState([]);
  const [myListings, setMyListings] = useState([]);
  const [application, setApplication] = useState(null);
  const [user] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("fairsplit_user") || "null");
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
  const [success, setSuccess] = useState("");

  const isBusinessOwner = user?.role === "business_owner";
  const isAdmin = user?.role === "admin";
  const isApproved = application?.status === "approved" && isBusinessOwner;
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
    try {
      const res = await fetch(
        `${API_URL}/api/business-applications/my`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to load application.");
      }

      setApplication(data);
    } catch (err) {
      setError(err.message || "Failed to load business application.");
    }
  }

  async function loadMyListings() {
    try {
      const res = await fetch(`${API_URL}/api/listings/my`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Failed to load your listings.");
      }

      setMyListings(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Failed to load your listings.");
    }
  }

  async function loadMarketplace() {
    await Promise.all([
      loadListings(),
      loadApplication(),
    ]);
  }

  useEffect(() => {
    loadMarketplace();
  }, [token]);

  useEffect(() => {
    if (isApproved) {
      loadMyListings();
    }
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

      await Promise.all([
        loadListings(),
        loadMyListings(),
      ]);
    } catch (err) {
      setError(err.message || "Failed to create listing.");
    } finally {
      setSubmitting(false);
    }
  }

  const filteredListings = useMemo(() => {
    return listings.filter((listing) => {
      const matchesCategory =
        category === "All" ||
        listing.listing_type === category.toLowerCase();

      const query = search.toLowerCase();

      const matchesSearch =
        listing.title?.toLowerCase().includes(query) ||
        listing.description?.toLowerCase().includes(query) ||
        listing.location?.toLowerCase().includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [listings, search, category]);

  function renderListings(items) {
    if (items.length === 0) {
      return (
        <div className="text-center py-16 bg-slate-900 border border-slate-800 rounded-xl">
          <h3 className="text-lg font-semibold text-white">
            No listings found
          </h3>
          <p className="text-sm text-slate-400 mt-2">
            Try another search or check back later.
          </p>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((listing) => (
          <article
            key={listing.id}
            className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden hover:border-indigo-500/60 transition"
          >
            {listing.image_url ? (
              <img
                src={listing.image_url}
                alt={listing.title}
                className="w-full h-48 object-cover"
              />
            ) : (
              <div className="w-full h-48 bg-slate-800 flex items-center justify-center text-slate-500">
                No image available
              </div>
            )}

            <div className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-white">
                  {listing.title}
                </h3>
                <span className="text-xs text-indigo-300 bg-indigo-500/10 px-2 py-1 rounded-full capitalize">
                  {listing.listing_type}
                </span>
              </div>

              <p className="text-sm text-slate-400 line-clamp-2">
                {listing.description || "No description available."}
              </p>

              {listing.location && (
                <p className="text-xs text-slate-500">
                  {listing.location}
                </p>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                <div>
                  <p className="text-xs text-slate-500">Price</p>
                  <p className="font-semibold text-white">
                    ₱{formatCurrency(listing.price)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedListing(listing)}
                  className="text-sm text-indigo-400 hover:text-indigo-300"
                >
                  View details
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    );
  }

  if (selectedListing) {
    return (
      <section className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedListing(null)}
          className="text-sm text-indigo-400 hover:text-indigo-300"
        >
          ← Back to Marketplace
        </button>

        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          {selectedListing.image_url ? (
            <img
              src={selectedListing.image_url}
              alt={selectedListing.title}
              className="w-full h-64 sm:h-80 object-cover"
            />
          ) : (
            <div className="w-full h-64 sm:h-80 bg-slate-800 flex items-center justify-center text-slate-500">
              No image available
            </div>
          )}

          <div className="p-5 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div>
                <span className="text-xs text-indigo-300 bg-indigo-500/10 px-3 py-1 rounded-full capitalize">
                  {selectedListing.listing_type}
                </span>

                <h2 className="text-2xl sm:text-3xl font-bold text-white mt-3">
                  {selectedListing.title}
                </h2>

                {selectedListing.location && (
                  <p className="text-sm text-slate-400 mt-2">
                    <span className="mr-1">📍</span>
                    {selectedListing.location}
                  </p>
                )}
              </div>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 min-w-40">
                <p className="text-xs text-slate-500">Listed Price</p>
                <p className="text-2xl font-bold text-white mt-1">
                  ₱{formatCurrency(selectedListing.price)}
                </p>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-5">
              <h3 className="text-lg font-semibold text-white">
                About this listing
              </h3>
              <p className="text-sm text-slate-300 leading-7 mt-2 whitespace-pre-wrap">
                {selectedListing.description || "No description available."}
              </p>
            </div>

            {selectedListing.external_url && (
              <div className="border-t border-slate-800 pt-5">
                <h3 className="text-sm font-semibold text-white">
                  Website or Booking Link
                </h3>
                <a
                  href={selectedListing.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-sm text-indigo-400 hover:text-indigo-300 mt-2 break-all"
                >
                  Visit business website
                </a>
              </div>
            )}

            {!isBusinessOwner && !isAdmin && (
              <div className="border-t border-slate-800 pt-5">
                <p className="text-sm text-slate-400 mb-4">
                  Want to visit or purchase this with your friends? Start an
                  ambagan and split the cost.
                </p>

                <button
                  type="button"
                  onClick={() => onAddToAmbagan(selectedListing)}
                  className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-6 py-3 rounded-lg"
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
        <p className="text-sm text-slate-400 mt-1">
          Discover places, activities, and products to share with friends.
        </p>
      </div>

      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 text-sm text-emerald-300">
          {success}
        </div>
      )}

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {isPending && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-5">
          <h3 className="font-semibold text-amber-300">
            Application Pending
          </h3>
          <p className="text-sm text-slate-300 mt-2">
            Your business registration is waiting for admin approval.
            You can browse the marketplace while waiting.
          </p>
        </div>
      )}

      {isRejected && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-5">
          <h3 className="font-semibold text-rose-300">
            Application Rejected
          </h3>
          <p className="text-sm text-slate-300 mt-2">
            Your business application was not approved. Please contact the administrator for more information.
          </p>
        </div>
      )}

      {isApproved && (
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-4">
          <button
            onClick={() => {
              setActiveTab("browse");
              setShowForm(false);
            }}
            className={`px-4 py-2 rounded-lg text-sm ${
              activeTab === "browse"
                ? "bg-indigo-600 text-white"
                : "bg-slate-900 text-slate-400"
            }`}
          >
            Browse Marketplace
          </button>

          <button
            onClick={() => {
              setActiveTab("my-listings");
              setShowForm(false);
            }}
            className={`px-4 py-2 rounded-lg text-sm ${
              activeTab === "my-listings"
                ? "bg-indigo-600 text-white"
                : "bg-slate-900 text-slate-400"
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
            className="px-4 py-2 rounded-lg text-sm bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            {showForm ? "Cancel" : "+ Add Listing"}
          </button>
        </div>
      )}

      {showForm && isApproved && (
        <form
          onSubmit={handleSubmit}
          className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-lg font-semibold text-white">
            Create a Listing
          </h3>

          <div>
            <label className="block text-sm text-slate-300 mb-2">
              Listing Title
            </label>
            <input
              name="title"
              value={form.title}
              onChange={handleFormChange}
              required
              maxLength={150}
              placeholder="Example: Beach Resort Package"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white"
            />
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-2">
              Description
            </label>
            <textarea
              name="description"
              value={form.description}
              onChange={handleFormChange}
              rows="3"
              placeholder="Describe the listing..."
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-slate-300 mb-2">
                Category
              </label>
              <select
                name="listingType"
                value={form.listingType}
                onChange={handleFormChange}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white"
              >
                {FILTERS.filter((item) => item !== "All").map((item) => (
                  <option key={item} value={item.toLowerCase()}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-2">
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
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-2">
              Location
            </label>
            <input
              name="location"
              value={form.location}
              onChange={handleFormChange}
              placeholder="Example: Batangas, Philippines"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white"
            />
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-2">
              Image URL
            </label>
            <input
              name="imageUrl"
              type="url"
              value={form.imageUrl}
              onChange={handleFormChange}
              placeholder="https://example.com/image.jpg"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white"
            />
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-2">
              External Website or Booking Link
            </label>
            <input
              name="externalUrl"
              type="url"
              value={form.externalUrl}
              onChange={handleFormChange}
              placeholder="https://example.com"
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium py-3 rounded-lg"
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
              className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-sm text-white outline-none focus:border-indigo-500"
            />

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-sm text-white outline-none"
            >
              {FILTERS.map((filter) => (
                <option key={filter} value={filter}>
                  {filter}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="text-center text-slate-400 py-10">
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
            <p className="text-sm text-slate-400 mt-1">
              Manage and view the listings published by your business.
            </p>
          </div>

          {renderListings(myListings)}
        </>
      )}
    </section>
  );
}