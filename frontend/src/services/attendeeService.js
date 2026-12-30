import { reservationAPI, ticketingAPI } from "./api";

// Load authenticated attendee data
export async function loadAttendee() {
  const [bookings, tickets] = await Promise.all([
    reservationAPI.get("/api/v1/reservations/mine"),
    ticketingAPI.get("/api/v1/tickets/mine"),
  ]);

  return {
    bookings: bookings.data,
    tickets: tickets.data,
  };
}
