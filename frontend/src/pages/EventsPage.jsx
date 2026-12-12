import { useEffect, useRef, useState } from "react";
import { Calendar, MapPin, Search, RotateCcw, Users, Ticket } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import BookModal from "../components/BookModal";

const EMPTY_FILTERS = {
  name: "",
  venue: "",
  category: "",
  start_date: "",
  end_date: "",
  min_price: "",
  max_price: "",
};

const CATEGORY_COLORS = {
  concert: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200",
  conference: "bg-sky-50 text-sky-700 border-sky-200",
  sports: "bg-emerald-50 text-emerald-700 border-emerald-200",
  theatre: "bg-amber-50 text-amber-700 border-amber-200",
};

export default function EventsPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const bannerTimerRef = useRef(null);

  useEffect(() => {
    return () => clearTimeout(bannerTimerRef.current);
  }, []);

  const loadUpcoming = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getUpcomingEvents(token);
      setEvents(data);
    } catch (err) {
      setError(err.message || "Could not load events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUpcoming();
  }, [token]);

  const handleSearch = async (e) => {
    e.preventDefault();
    const hasFilter = Object.values(filters).some((v) => String(v).trim() !== "");
    if (!hasFilter) {
      return loadUpcoming();
    }

    if (
      filters.min_price !== "" &&
      filters.max_price !== "" &&
      Number(filters.min_price) > Number(filters.max_price)
    ) {
      setError("Minimum price cannot exceed maximum price.");
      return;
    }

    if (
      filters.start_date &&
      filters.end_date &&
      new Date(filters.start_date) > new Date(filters.end_date)
    ) {
      setError("Start date cannot be after end date.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const params = {
        name: filters.name,
        venue: filters.venue,
        category: filters.category,
        min_price: filters.min_price,
        max_price: filters.max_price,
        start_date: filters.start_date ? new Date(filters.start_date).toISOString() : "",
        end_date: filters.end_date ? new Date(filters.end_date).toISOString() : "",
      };
      const data = await api.searchEvents(params, token);
      setEvents(data);
    } catch (err) {
      setError(err.message || "Search failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    loadUpcoming();
  };

  const handleBookConfirm = async (eventId, tickets) => {
    await api.bookTickets(eventId, tickets, token);
    clearTimeout(bannerTimerRef.current);
    setBanner(`Successfully booked ${tickets} ticket${tickets > 1 ? "s" : ""}!`);
    bannerTimerRef.current = setTimeout(() => setBanner(""), 4000);
    await loadUpcoming();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Upcoming Events</h1>
          <p className="text-sm text-slate-500">
            Browse live concerts, conferences, sports, and theatre shows.
          </p>
        </div>
        <span className="text-xs font-medium text-slate-500">
          Showing {events.length} event{events.length === 1 ? "" : "s"}
        </span>
      </div>

      {banner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {banner}
        </div>
      )}

      <form
        onSubmit={handleSearch}
        className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Event name..."
            value={filters.name}
            onChange={(e) => setFilters({ ...filters, name: e.target.value })}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <input
            type="text"
            placeholder="Venue..."
            value={filters.venue}
            onChange={(e) => setFilters({ ...filters, venue: e.target.value })}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <select
            value={filters.category}
            onChange={(e) => setFilters({ ...filters, category: e.target.value })}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Categories</option>
            <option value="concert">Concert</option>
            <option value="conference">Conference</option>
            <option value="sports">Sports</option>
            <option value="theatre">Theatre</option>
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              placeholder="Min ₹"
              value={filters.min_price}
              onChange={(e) => setFilters({ ...filters, min_price: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="number"
              min="0"
              placeholder="Max ₹"
              value={filters.max_price}
              onChange={(e) => setFilters({ ...filters, max_price: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 max-w-xl">
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500 whitespace-nowrap">From</label>
              <input
                type="datetime-local"
                value={filters.start_date}
                onChange={(e) => setFilters({ ...filters, start_date: e.target.value })}
                className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500 whitespace-nowrap">To</label>
              <input
                type="datetime-local"
                value={filters.end_date}
                onChange={(e) => setFilters({ ...filters, end_date: e.target.value })}
                className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-sm font-medium"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-xs"
            >
              <Search className="w-4 h-4" />
              Search
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <Ticket className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="font-semibold text-slate-800">No events found</h3>
          <p className="text-sm text-slate-500 mt-1">
            Try clearing filters or ask an Admin to add upcoming events.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {events.map((event) => {
            const isPast = new Date(event.date_time) <= new Date();
            const isSoldOut = event.seats_available <= 0;
            const disabled = isPast || isSoldOut;
            const badgeStyle =
              CATEGORY_COLORS[event.category.toLowerCase()] ||
              "bg-slate-100 text-slate-700 border-slate-200";

            return (
              <div
                key={event.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border capitalize ${badgeStyle}`}
                    >
                      {event.category}
                    </span>
                    <span className="text-xs font-mono text-slate-400">{event.event_code}</span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 leading-snug">{event.name}</h3>

                  <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                    <p className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="truncate">{event.venue}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{new Date(event.date_time).toLocaleString()}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className={isSoldOut ? "text-rose-600 font-medium" : ""}>
                        {isSoldOut ? "Sold Out" : `${event.seats_available} seats available`}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-400 block">Per Ticket</span>
                    <span className="text-lg font-bold text-slate-900">
                      ₹{Number(event.ticket_price).toFixed(2)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setSelectedEvent(event)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                      disabled
                        ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                        : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs"
                    }`}
                  >
                    {isPast ? "Event Started" : isSoldOut ? "Sold Out" : "Book"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedEvent && (
        <BookModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onConfirm={handleBookConfirm}
        />
      )}
    </div>
  );
}
