import { useState } from "react";
import { X, Ticket } from "lucide-react";

export default function BookModal({ event, onClose, onConfirm }) {
  const [tickets, setTickets] = useState("1");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const maxTickets = Math.max(1, event.seats_available);
  const parsedTickets = Number(tickets);
  const displayCount = Number.isFinite(parsedTickets) && parsedTickets > 0 ? parsedTickets : 0;
  const totalPrice = (event.ticket_price * displayCount).toFixed(2);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const parsed = Number(tickets);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > event.seats_available) {
      setError(`Enter a whole number between 1 and ${event.seats_available}.`);
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm(event.id, parsed);
      onClose();
    } catch (err) {
      setError(err.message || "Booking failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Ticket className="w-5 h-5 text-indigo-600" />
            <h2 className="font-semibold text-slate-900">Book Tickets</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
            <span className="text-xs font-mono text-indigo-600 font-semibold">
              {event.event_code}
            </span>
            <h3 className="font-bold text-slate-900 mt-0.5">{event.name}</h3>
            <p className="text-sm text-slate-600 mt-1">{event.venue}</p>
            <p className="text-xs text-slate-500 mt-1">
              {new Date(event.date_time).toLocaleString()}
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-sm font-medium text-slate-700">Number of Tickets</label>
              <span className="text-xs text-slate-500">
                {event.seats_available} seat{event.seats_available === 1 ? "" : "s"} left
              </span>
            </div>
            <input
              type="number"
              min={1}
              max={maxTickets}
              step={1}
              required
              value={tickets}
              onChange={(e) => setTickets(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-sm text-slate-600">Total Amount</span>
            <span className="text-xl font-bold text-slate-900">₹{totalPrice}</span>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium text-sm hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm shadow-sm"
            >
              {submitting ? "Booking..." : "Confirm Booking"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
