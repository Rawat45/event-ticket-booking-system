import { Ticket, Calendar, BookmarkCheck, ShieldCheck, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function Navbar({ activeTab, onChangeTab }) {
  const { user, isAdmin, logout } = useAuth();

  const navItems = [
    { id: "events", label: "Events", icon: Calendar },
    { id: "bookings", label: "My Bookings", icon: BookmarkCheck },
    ...(isAdmin ? [{ id: "admin", label: "Admin Panel", icon: ShieldCheck }] : []),
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onChangeTab("events")}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="p-2 rounded-xl bg-indigo-600 text-white shadow-sm">
            <Ticket className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-slate-900 tracking-tight block leading-none">
              TicketCraft
            </span>
            <span className="text-[11px] text-slate-500">Event Booking System</span>
          </div>
        </button>

        <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-medium transition ${
                activeTab === id
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden md:block text-right">
            <p className="text-sm font-medium text-slate-800 leading-tight">{user?.name}</p>
            <p className="text-xs text-slate-500 uppercase tracking-wide">{user?.role}</p>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-sm font-medium transition"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
