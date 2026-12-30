import { resumeTrace, logEvent } from "../services/observability.js";
import { validQuantity, limitMessage } from "../services/bookingLimit.js";
import {
  findReservation,
  savePayPalOrder,
} from "../models/reservationModel.js";

import {
  calculatePayment,
  createPayPalOrder,
} from "../services/paymentService.js";

// Get payment summary
export async function getPaymentQuote(req, res) {
  try {
    const booking = await findReservation(req.params.id);

    if (!booking || booking.attendeeId !== req.user.userId) {
      return res.status(404).json({
        message: "Reservation not found",
      });
    }
    resumeTrace(booking.correlationId, res);

    if (!validQuantity(booking.quantity)) {
      return res.status(409).json({ message: limitMessage });
    }

    if (
      booking.reservationStatus !== "PENDING" ||
      booking.paymentStatus !== "PENDING"
    ) {
      return res.status(409).json({
        message: "Reservation unavailable for payment",
      });
    }

    if (
      !booking.expiresAt ||
      !Number.isFinite(Date.parse(booking.expiresAt)) ||
      Date.now() >= Date.parse(booking.expiresAt)
    ) {
      return res.status(409).json({
        message: "Reservation expired or missing expiry time",
      });
    }

    const quote = await calculatePayment(booking);

    res.status(200).json(quote);
  } catch (error) {
    logEvent("paymentcontroller_failed","error",{error});

    if (error.name === "ConditionalCheckFailedException") {
      return res.status(409).json({
        message: "Reservation is no longer available",
      });
    }

    res.status(503).json({
      message: "Payment calculation temporarily unavailable",
    });
  }
}

// Create payment order
export async function createOrder(req, res) {
  try {
    const booking = await findReservation(req.params.id);

    // Check reservation
    if (!booking || booking.attendeeId !== req.user.userId) {
      return res.status(404).json({
        message: "Reservation not found",
      });
    }
    resumeTrace(booking.correlationId, res);

    // Check reservation status
    if (!validQuantity(booking.quantity)) {
      return res.status(409).json({ message: limitMessage });
    }

    if (
      booking.reservationStatus !== "PENDING" ||
      booking.paymentStatus !== "PENDING"
    ) {
      return res.status(409).json({
        message: "Reservation unavailable for payment",
      });
    }

    // Check expiry
    const expiry = Date.parse(booking.expiresAt);

    if (!Number.isFinite(expiry) || Date.now() >= expiry) {
      return res.status(409).json({
        message: "Reservation expired",
      });
    }

    // Reuse existing order
    if (booking.paypalOrderId) {
      return res.status(200).json({
        orderId: booking.paypalOrderId,
      });
    }

    // Create PayPal order
    const order = await createPayPalOrder(booking);

    if (!order.id || order.status !== "CREATED") {
      return res.status(502).json({
        message: "Invalid PayPal response",
      });
    }

    // Save order ID
    await savePayPalOrder(booking.reservationId, order.id);

    res.status(201).json({
      message: "PayPal order created successfully",
      orderId: order.id,
      status: order.status,
    });
  } catch (error) {
    logEvent("paymentcontroller_failed","error",{error});

    if (error.name === "ConditionalCheckFailedException") {
      return res.status(409).json({
        message: "Reservation is no longer available",
      });
    }

    res.status(503).json({
      message: "Unable to create PayPal order",
    });
  }
}
