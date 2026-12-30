import { logEvent } from "../services/observability.js";
import { saveTickets, recordFailure } from "../models/ticketModel.js";

export async function issueBatch(request) {
  const { reservationId, eventId, attendeeId, quantity, ticketPrice, currency } = request;
  // New bookings are capped at 20. Honour older paid orders in batches of 50.
  const previous = request.issuedCount ?? 0;
  if (!reservationId || request.requestId !== reservationId ||
      !Number.isSafeInteger(quantity) || quantity < 1 ||
      !Number.isInteger(previous) || previous < 0 || previous >= quantity ||
      previous !== (request.ticketIds?.length ?? 0)) {
    throw new RangeError("Invalid ticket request");
  }

  const issuedAt = new Date().toISOString();
  const size = Math.min(50, quantity - previous);
  const items = Array.from({ length: size }, (_, index) => ({
    
    reservationId, eventId, attendeeId, ticketPrice, currency,
    ticketNumber: previous + index + 1,
    ...(quantity > 50 ? { batched: true } : {}),
    ticketStatus: "VALID",
    issuedAt,
  }));

  await saveTickets(request, items);
  return items;
}

export async function issueTickets(request) {
  // Issue a single pass for the full paid quantity. Only legacy bulk orders use batches.
  if (Number.isInteger(request.quantity) && request.quantity >= 1 && request.quantity <= 20) {
    const { reservationId, eventId, attendeeId, quantity, ticketPrice, currency } = request;
    if (!reservationId || request.requestId !== reservationId || request.issuedCount || request.ticketIds?.length) {
      throw new RangeError("Inconsistent ticket request");
    }
    const ticket = {
       reservationId, eventId, attendeeId,
      ticketNumber: 1, quantity, ticketPrice, currency,
      ticketStatus: "VALID", issuedAt: new Date().toISOString(),
    };
    await saveTickets(request, [ticket]);
    return [ticket];
  }

  const tickets = [];
  let current = request;
  while (true) {
    try {
      const batch = await issueBatch(current);
      tickets.push(...batch);
      const ids = [...(current.ticketIds ?? []), ...batch.map(item => item.ticketId)];
      if (ids.length === request.quantity) return tickets;
      current = { ...request, issuedCount: ids.length, ticketIds: ids, retryCount: 0 };
    } catch (error) {
      error.batchRequest = current;
      throw error;
    }
  }
}

export async function handleFailure(request, error) {
  const current = error.batchRequest ?? request;
  if (error.response?.status === 409) return;
  const permanent = error instanceof RangeError || error.name === "ValidationException" ||
    error.response?.status === 422;
  const delay = permanent ? undefined : [5000, 15000, 60000][current.retryCount ?? 0];
  const changed = await recordFailure(current, error.name, delay);
  if (changed) logEvent(delay ? "ticket_retry" : "ticket_failed","error",{error,delayMs:delay});
}
