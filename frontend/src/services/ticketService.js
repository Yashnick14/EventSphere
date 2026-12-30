import { ticketingAPI } from "./api";

// Retrieve authenticated attendee's tickets
export async function getTickets(id) {
  const { data } = await ticketingAPI.get(
    `/api/v1/tickets/reservation/${encodeURIComponent(id)}`,
  );

  return data.tickets;
}
