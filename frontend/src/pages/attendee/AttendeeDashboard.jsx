import RefreshButton from "../../components/RefreshButton";
import usePageData from "../../hooks/usePageData";
import { Portal } from "../../components/Portal";
import { Outlet, useLocation } from "react-router-dom";
import { getEvents } from "../../services/eventService";
import { loadAttendee } from "../../services/attendeeService";

async function loadBookings() {
  const [events, records] = await Promise.all([getEvents(), loadAttendee()]);
  return records.bookings.map(b => ({
    ...b, event: events.find(e => e.eventId === b.eventId),
    tickets: records.tickets.filter(t => t.reservationId === b.reservationId),
  }));
}

export default function AttendeeDashboard() {
  const { data, error, refresh, refreshing } = usePageData(loadBookings, "Could not load bookings. Check your services.");
  const path = useLocation().pathname;
  const section = path.endsWith("/reservations") ? "Active reservations" : path.endsWith("/history") ? "Booking history" : "My tickets";
  return <Portal title="My bookings">
    <div className="es-head">
      <div><h2>{section}</h2><p>Bookings made in this browser</p></div>
      <RefreshButton onRefresh={refresh} refreshing={refreshing}/>
    </div>
    {error ? <p role="alert">Could not load bookings. Check the services and refresh.</p>
      : data ? <Outlet context={{bookings:data,refresh}}/> : <p role="status">Loading bookings…</p>}
  </Portal>;
}
