import {
  correlationId,
  resumeTrace,
  logEvent,
} from "../services/observability.js";
import { validQuantity, limitMessage } from "../services/bookingLimit.js";
import { getBookingEvent } from "../services/eventService.js";
import axios from "axios";

import {
  saveReservation,
  findReservation,
  releaseReservation,
} from "../models/reservationModel.js";

// Create a reservation
export async function createReservation(req, res) {
  const { eventId, quantity, reservationId } = req.body || {};

  const attendeeId = req.user.userId;

  // Validate input
  if (
    typeof eventId !== "string" ||
    typeof attendeeId !== "string" ||
    typeof reservationId !== "string" ||
    !eventId.trim() ||
    !attendeeId.trim() ||
    !reservationId.trim()
  ) {
    return res.status(400).json({
      message: "Missing or invalid reservation details",
    });
  }

  // Validate ticket quantity
  if (!validQuantity(quantity)) {
    return res.status(400).json({
      message: limitMessage,
    });
  }

  try {
    // Check for duplicate requests
    const existing = await findReservation(reservationId);

    if (existing) {
      if (
        existing.attendeeId !== attendeeId ||
        existing.eventId !== eventId ||
        existing.quantity !== quantity
      ) {
        return res.status(409).json({
          message: "Reservation ID already used",
        });
      }

      resumeTrace(existing.correlationId, res);
      return res.status(200).json(existing);
    }

    // Retrieve event through authenticated internal API
    const event = await getBookingEvent(eventId);

    // Validate Event Service response
    if (
      !event ||
      event.eventId !== eventId ||
      event.status !== "PUBLISHED" ||
      !Number.isFinite(event.ticketPrice) ||
      event.ticketPrice < 0 ||
      event.currency !== "LKR" ||
      (event.revision !== undefined &&
        (!Number.isSafeInteger(event.revision) || event.revision < 0))
    ) {
      return res.status(502).json({
        message: "Invalid response from Event Service",
      });
    }

    const day = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Colombo",
    }).format(new Date());
    if (!event.eventDate || event.eventDate < day || event.deletedAt) {
      return res
        .status(409)
        .json({ message: "This event is no longer available." });
    }

    // Create reservation details
    const reservation = {
      correlationId: correlationId(),
      reservationId,
      eventId,
      attendeeId,
      quantity,
      ticketPrice: event.ticketPrice,
      totalAmount: event.ticketPrice * quantity,
      currency: event.currency,
      reservationStatus: "PENDING",
      paymentStatus: "PENDING",
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    };

    // Save reservation and reduce available capacity
    await saveReservation(reservation, event.revision ?? 0);

    logEvent("reservation_created", "info", { quantity });
    res.status(201).json(reservation);
  } catch (error) {
    // Avoid logging sensitive authentication details
    logEvent("reservation_creation_failed", "error", { error });

    // Transaction failed
    if (error.name === "TransactionCanceledException") {
      return res.status(409).json({
        message: "Reservation conflict or insufficient tickets",
      });
    }

    // Event does not exist
    if (error.response?.status === 404) {
      return res.status(404).json({
        message: "Event not found",
      });
    }

    // Event Service unavailable
    if (axios.isAxiosError(error)) {
      return res.status(503).json({
        message: "Event Service temporarily unavailable",
      });
    }

    res.status(500).json({
      message: "Failed to create reservation",
    });
  }
}

// Get reservation by ID
export async function getReservation(req, res) {
  try {
    const reservation = await findReservation(req.params.id);

    // Verify reservation ownership
    if (!reservation || reservation.attendeeId !== req.user.userId) {
      return res.status(404).json({
        message: "Reservation not found",
      });
    }

    res.status(200).json(reservation);
  } catch (error) {
    logEvent("reservation_retrieval_failed", "error", { error });

    res.status(500).json({
      message: "Failed to retrieve reservation",
    });
  }
}

// Cancel reservation
export async function cancelReservation(req, res) {
  try {
    const reservation = await findReservation(req.params.id);

    // Verify reservation ownership
    if (!reservation || reservation.attendeeId !== req.user.userId) {
      return res.status(404).json({
        message: "Reservation not found",
      });
    }

    // Check reservation and payment status
    if (
      reservation.reservationStatus !== "PENDING" ||
      reservation.paymentStatus !== "PENDING"
    ) {
      return res.status(409).json({
        message: "Reservation cannot be cancelled",
      });
    }

    // Cancel reservation and restore capacity
    await releaseReservation(reservation);

    res.status(200).json({
      message: "Reservation cancelled successfully",
      reservationId: reservation.reservationId,
      reservationStatus: "CANCELLED",
    });
  } catch (error) {
    logEvent("reservation_cancellation_failed", "error", { error });

    if (error.name === "TransactionCanceledException") {
      return res.status(409).json({
        message: "Reservation could not be cancelled",
      });
    }

    res.status(500).json({
      message: "Failed to cancel reservation",
    });
  }
}
