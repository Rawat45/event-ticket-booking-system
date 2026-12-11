import { useEffect, useState } from "react";
import { Calendar, MapPin, Ticket, CheckCircle2, XCircle } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

export default function MyBookingsPage() {
  const { token } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);

  const loadBookings = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getMyBookings(token);
      setBookings(data);
    } catch (err) {
      setError(err.message || "Failed to load bookings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, [token]);

  const handleCancel = async (bookingId) => {
    setError("");
    setCancellingId(bookingId);
    try {
      await api.cancelBooking(bookingId, token);
      await loadBookings();
    } catch (err) {
      setError(err.message || "Could not cancel booking.");
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Bookings</h1>
        <p className="text-sm text-slate-500">
          Track confirmed tickets or cancel before an event begins.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center">
          <Ticket className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="font-semibold text-slate-800">No bookings yet</h3>
          <p className="text-sm text-slate-500 mt-1">
            Head to the Events tab to reserve your first ticket.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const event = booking.event;
            const isConfirmed = booking.status === "confirmed";
            const eventStarted = event ? new Date(event.date_time) <= new Date() : true;
            const canCancel = isConfirmed && !eventStarted;

            return (
              <div
                key={booking.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        isConfirmed
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {isConfirmed ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {booking.status}
                    </span>
                    {event?.event_code && (
                      <span className="text-xs font-mono text-slate-400">{event.event_code}</span>
                    )}
                    <span className="text-xs text-slate-400">
                      Booked {new Date(booking.booked_at).toLocaleString()}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900">
                    {event?.name || `Event #${booking.event_id}`}
                  </h3>

                  {event && (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-slate-400" />
                        {event.venue}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        {new Date(event.date_time).toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between md:justify-end gap-5 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100">
                  <div className="text-left md:text-right">
                    <p className="text-xs text-slate-500">
                      {booking.tickets} ticket{booking.tickets > 1 ? "s" : ""}
                    </p>
                    <p className="text-lg font-bold text-slate-900">
                      ₹{Number(booking.total_price).toFixed(2)}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking.id)}
                      className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-sm transition disabled:opacity-60"
                    >
                      {cancellingId === booking.id ? "Cancelling..." : "Cancel"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
