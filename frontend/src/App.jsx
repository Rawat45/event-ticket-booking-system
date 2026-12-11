import { useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import AuthPage from "./pages/AuthPage";
import EventsPage from "./pages/EventsPage";
import MyBookingsPage from "./pages/MyBookingsPage";
import AdminPage from "./pages/AdminPage";

function MainShell() {
  const { isAuthenticated, isAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState("events");

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  const resolvedTab = activeTab === "admin" && !isAdmin ? "events" : activeTab;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar activeTab={resolvedTab} onChangeTab={setActiveTab} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {resolvedTab === "events" && <EventsPage />}
        {resolvedTab === "bookings" && <MyBookingsPage />}
        {resolvedTab === "admin" && isAdmin && <AdminPage />}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainShell />
    </AuthProvider>
  );
}
