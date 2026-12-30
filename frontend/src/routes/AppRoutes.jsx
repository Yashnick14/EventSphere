import { Routes, Route, Navigate } from "react-router-dom";

import MainLayout from "../layouts/MainLayout";
import ProtectedRoute from "../auth/ProtectedRoute";

// Public Pages
import Home from "../pages/Home";
import Events from "../pages/Events";
import EventDetails from "../pages/EventDetails";
import NotFound from "../pages/NotFound";
import ServiceStatus from "../pages/ServiceStatus";

// Authentication
import Login from "../auth/Login";
import Register from "../auth/Register";

// Attendee Pages
import AttendeeDashboard from "../pages/attendee/AttendeeDashboard";
import MyTickets from "../pages/attendee/MyTickets";
import MyReservations from "../pages/attendee/MyReservations";
import BookingHistory from "../pages/attendee/BookingHistory";

// Organiser Pages
import OrganiserDashboard from "../pages/organiser/OrganiserDashboard";
import ManageEvents from "../pages/organiser/ManageEvents";
import CreateEvent from "../pages/organiser/CreateEvent";
import EditEvent from "../pages/organiser/EditEvent";

// Staff Pages
import StaffDashboard from "../pages/staff/StaffDashboard";
import ValidateTicket from "../pages/staff/ValidateTicket";

function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        {/* Public Routes */}
        <Route path="/" element={<Home />} />
        <Route path="/events" element={<Events />} />
        <Route path="/events/:id" element={<EventDetails />} />

        {/* Attendee Routes */}
        <Route element={<ProtectedRoute allowedRoles={["Attendee"]} />}>
          <Route path="/attendee" element={<AttendeeDashboard />}>
            <Route index element={<MyTickets />} />
            <Route path="tickets" element={<MyTickets />} />
            <Route path="reservations" element={<MyReservations />} />
            <Route path="history" element={<BookingHistory />} />
          </Route>
        </Route>

        {/* Organiser Routes */}
        <Route element={<ProtectedRoute allowedRoles={["Organiser"]} />}>
          <Route path="/organiser" element={<OrganiserDashboard />}>
            <Route path="events" element={<ManageEvents />} />
            <Route path="capacity" element={<Navigate to="/organiser/events" replace />} />
            <Route path="create" element={<CreateEvent />} />
            <Route path="edit/:id" element={<EditEvent />} />
          </Route>
        </Route>

        {/* Staff Routes */}
        <Route element={<ProtectedRoute allowedRoles={["Staff"]} />}>
          <Route path="/staff" element={<StaffDashboard />} />

          <Route path="/staff/history" element={<StaffDashboard full />} />

          <Route path="/staff/validate" element={<ValidateTicket />} />
        </Route>
      </Route>

      {/* Authentication Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Development Routes */}
      {import.meta.env.DEV && (
        <Route path="/service-status" element={<ServiceStatus />} />
      )}

      {/* Page Not Found */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default AppRoutes;
