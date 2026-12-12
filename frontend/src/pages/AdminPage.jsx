import { useEffect, useRef, useState } from "react";
import { Plus, Pencil, Trash2, Users } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

const PRESET_CATEGORIES = ["concert", "conference", "sports", "theatre"];

const EMPTY_FORM = {
  event_code: "",
  name: "",
  venue: "",
  category: "concert",
  date_time: "",
  ticket_price: "",
  seats_available: "",
};

function toLocalDateTimeInput(isoString) {
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function AdminPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const flashTimerRef = useRef(null);

  useEffect(() => {
    return () => clearTimeout(flashTimerRef.current);
  }, []);

  const flash = (text) => {
    clearTimeout(flashTimerRef.current);
    setMessage(text);
    flashTimerRef.current = setTimeout(() => setMessage(""), 3500);
  };

  const loadAllEvents = async () => {
    setLoading(true);
    try {
      const data = await api.searchEvents({}, token);
      setEvents(data);
    } catch (err) {
      setError(err.message || "Could not load events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllEvents();
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        event_code: form.event_code.trim(),
        name: form.name.trim(),
        venue: form.venue.trim(),
        category: form.category,
        date_time: new Date(form.date_time).toISOString(),
        ticket_price: Number(form.ticket_price),
        seats_available: parseInt(form.seats_available, 10),
      };

      if (editingId) {
        await api.updateEvent(editingId, payload, token);
        flash("Event updated successfully.");
      } else {
        await api.createEvent(payload, token);
        flash("Event created successfully.");
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      await loadAllEvents();
    } catch (err) {
      setError(err.message || "Failed to save event.");
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (ev) => {
    setEditingId(ev.id);
    setForm({
      event_code: ev.event_code,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      date_time: toLocalDateTimeInput(ev.date_time),
      ticket_price: String(ev.ticket_price),
      seats_available: String(ev.seats_available),
    });
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id) => {
    setError("");
    try {
      await api.deleteEvent(id, token);
      flash("Event deleted.");
      if (editingId === id) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
      await loadAllEvents();
    } catch (err) {
      setError(err.message || "Could not delete event.");
    }
  };

  const handleAddSeats = async (id) => {
    const seats = parseInt(seatInputs[id], 10);
    if (!Number.isInteger(seats) || seats < 1) {
      setError("Enter a valid positive whole number of seats to add.");
      return;
    }
    setError("");
    try {
      await api.addSeats(id, seats, token);
      setSeatInputs((prev) => ({ ...prev, [id]: "" }));
      flash(`Added ${seats} seats.`);
      await loadAllEvents();
    } catch (err) {
      setError(err.message || "Could not add seats.");
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Admin Event Manager</h1>
        <p className="text-sm text-slate-500">
          Create, update, delete events, and manage seat inventory.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {message}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {editingId ? "Edit Event" : "Create New Event"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Event Code</label>
            <input
              type="text"
              required
              placeholder="EVT-2027-01"
              value={form.event_code}
              onChange={(e) => setForm({ ...form, event_code: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Event Name</label>
            <input
              type="text"
              required
              placeholder="Sunburn Arena"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Venue</label>
            <input
              type="text"
              required
              placeholder="JLN Stadium, New Delhi"
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {PRESET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} className="capitalize">
                  {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </option>
              ))}
              {form.category && !PRESET_CATEGORIES.includes(form.category) && (
                <option value={form.category}>{form.category}</option>
              )}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Date & Time</label>
            <input
              type="datetime-local"
              required
              value={form.date_time}
              onChange={(e) => setForm({ ...form, date_time: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Price (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                placeholder="999"
                value={form.ticket_price}
                onChange={(e) => setForm({ ...form, ticket_price: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Seats</label>
              <input
                type="number"
                min="0"
                step="1"
                required
                placeholder="100"
                value={form.seats_available}
                onChange={(e) => setForm({ ...form, seats_available: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold shadow-xs"
        >
          <Plus className="w-4 h-4" />
          {submitting ? "Saving..." : editingId ? "Update Event" : "Create Event"}
        </button>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">All Events ({events.length})</h2>
        </div>

        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading events...</div>
        ) : events.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No events created yet. Use the form above to add your first event.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-semibold text-indigo-600">
                      {ev.event_code}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 capitalize">
                      {ev.category}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 mt-0.5">{ev.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {ev.venue} • {new Date(ev.date_time).toLocaleString()} • ₹
                    {Number(ev.ticket_price).toFixed(2)} •{" "}
                    <span className="font-medium text-slate-700">
                      {ev.seats_available} seats
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      placeholder="+Seats"
                      value={seatInputs[ev.id] || ""}
                      onChange={(e) =>
                        setSeatInputs((prev) => ({ ...prev, [ev.id]: e.target.value }))
                      }
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddSeats(ev.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => startEdit(ev)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(ev.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-medium"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
