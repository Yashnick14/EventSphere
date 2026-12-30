import { logEvent } from "../services/observability.js";
import { getRequest, getTicket } from "../models/qrModel.js";
import { createTicketQR } from "../services/qrService.js";

// Retrieve tickets for a reservation
export async function reservationTickets(req, res) {
  res.set("Cache-Control", "no-store");

  const attendeeId = req.user.userId;
  const id = req.params.id;

  try {
    const request = await getRequest(id);

    // Verify reservation ownership
    if (
      !request ||
      request.attendeeId !== attendeeId ||
      request.reservationId !== id
    ) {
      return res.status(404).json({
        message: "Reservation not found",
      });
    }

    // Ticket issuance in progress
    if (request.status === "PENDING") {
      return res.status(202).json({
        tickets: [],
      });
    }

    if (request.status === "FAILED") {
      return res.status(409).json({
        code: "ISSUANCE_FAILED",
        message: "Payment confirmed. Contact support with your reservation reference. Do not pay again.",
      });
    }

    // Check ticket issuance status
    if (request.status !== "COMPLETED" || !request.ticketIds?.length) {
      return res.status(409).json({
        message: "Tickets are unavailable",
      });
    }

    const tickets = [];

    for (const ticketId of request.ticketIds) {
      const ticket = await getTicket(ticketId);

      // Verify individual ticket ownership
      if (
        !ticket ||
        ticket.attendeeId !== attendeeId ||
        ticket.reservationId !== id
      ) {
        return res.status(404).json({
          message: "Ticket not found",
        });
      }

      tickets.push({
        number: ticket.ticketNumber,
        quantity: ticket.quantity ?? 1,
        status: ticket.ticketStatus,
        qr:
          ticket.ticketStatus === "VALID"
            ? await createTicketQR(ticketId)
            : null,
      });
    }

    res.status(200).json({ tickets });
  } catch (error) {
    logEvent("qrcontroller_failed","error",{error});

    res.status(500).json({
      message: "Could not load tickets",
    });
  }
}
