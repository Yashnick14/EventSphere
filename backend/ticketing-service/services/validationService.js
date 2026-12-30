import { getTicket, getRequest } from "../models/qrModel.js";
import { recordEntry } from "../models/validationModel.js";

// Validate scanned ticket
export async function validateTicket(qrCode, eventId, preview = false) {
  // Check QR code format
  const pattern =
    /^eventsphere:v1:([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;

  const ticketId = typeof qrCode === "string" && qrCode.match(pattern)?.[1];

  if (!ticketId || typeof eventId !== "string" || !eventId.trim()) {
    return [400, "Invalid QR code or missing event"];
  }

  // Retrieve ticket
  const ticket = await getTicket(ticketId);

  if (!ticket) {
    return [404, "Ticket not found"];
  }

  if (ticket.batched) {
    const request = await getRequest(ticket.reservationId);
    if (request?.status !== "COMPLETED" || !request.ticketIds.includes(ticketId)) {
      return [409, "Ticket issuance incomplete"];
    }
  }

  // Check event
  if (ticket.eventId !== eventId) {
    return [409, "Wrong event"];
  }

  // Prevent duplicate entry
  if (ticket.ticketStatus === "USED") {
    return [409, "Ticket already used"];
  }

  // Check ticket validity
  if (ticket.ticketStatus !== "VALID") {
    return [409, "Ticket is not valid"];
  }

  const quantity = ticket.quantity ?? 1;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
    return [409, "Invalid admission quantity"];
  }
  if (preview) return [200, "Ready for confirmation", quantity];

  try {
    const validatedAt = new Date().toISOString();

    await recordEntry(ticketId, eventId, validatedAt, quantity);

    return [200, "Entry approved for " + quantity + (quantity === 1 ? " person" : " people"), quantity];
  } catch (error) {
    // Handle simultaneous scans
    if (error.name === "TransactionCanceledException") {
      const current = await getTicket(ticketId);

      if (current?.ticketStatus === "USED") {
        return [409, "Ticket already used"];
      }
    }

    throw error;
  }
}
