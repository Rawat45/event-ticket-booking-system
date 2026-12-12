const API_BASE = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, { method = "GET", body, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && token && unauthorizedHandler) {
      unauthorizedHandler();
    }
    let message = "Something went wrong. Please try again.";
    if (data?.detail) {
      message = Array.isArray(data.detail)
        ? data.detail.map((err) => err.msg || String(err)).join(", ")
        : data.detail;
    }
    throw new ApiError(message, response.status);
  }

  return data;
}

export const api = {
  register: (payload) => request("/api/auth/register", { method: "POST", body: payload }),
  login: (payload) => request("/api/auth/login", { method: "POST", body: payload }),

  getUpcomingEvents: (token) => request("/api/events", { token }),
  searchEvents: (params, token) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== "" && value !== null && value !== undefined) {
        query.append(key, value);
      }
    });
    const qs = query.toString();
    return request(`/api/events/search${qs ? `?${qs}` : ""}`, { token });
  },
  createEvent: (payload, token) => request("/api/events", { method: "POST", body: payload, token }),
  updateEvent: (id, payload, token) =>
    request(`/api/events/${id}`, { method: "PUT", body: payload, token }),
  deleteEvent: (id, token) => request(`/api/events/${id}`, { method: "DELETE", token }),
  addSeats: (id, seats, token) =>
    request(`/api/events/${id}/add-seats`, { method: "POST", body: { seats }, token }),

  bookTickets: (id, tickets, token) =>
    request(`/api/events/${id}/book`, { method: "POST", body: { tickets }, token }),
  getMyBookings: (token) => request("/api/bookings/me", { token }),
  cancelBooking: (id, token) =>
    request(`/api/bookings/${id}/cancel`, { method: "POST", token }),
};
