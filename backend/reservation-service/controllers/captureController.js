import { resumeTrace, logEvent } from "../services/observability.js";
import { validQuantity, limitMessage } from "../services/bookingLimit.js";
import {
  findReservation,
  confirmReservation,
  changePaymentState,
} from "../models/reservationModel.js";
import {
  sandboxClient,
  matchesOrder,
  verifiedCapture,
} from "../services/captureService.js";

export async function captureOrder(req, res) {
  return verifyOrder(req, res, sandboxClient);
}

export async function verifyOrder(req, res, getClient) {
  try {
    const booking = await findReservation(req.params.id);
    if (!booking || booking.attendeeId !== req.user.userId) {
      return res.status(404).json({
        message: "Reservation not found",
      });
    }
    resumeTrace(booking.correlationId, res);
    const orderId = booking.paypalOrderId;
    if (
      !orderId ||
      orderId !== req.body?.orderId ||
      !/^[A-Za-z0-9]+$/.test(orderId)
    )
      return res.status(409).json({ message: "Order mismatch" });

    if (booking.paymentStatus === "PAID") return res.json(booking);
    const processing = booking.paymentStatus === "PROCESSING";
    if (
      booking.reservationStatus !== "PENDING" ||
      (!processing &&
        (booking.paymentStatus !== "PENDING" ||
          !(Date.parse(booking.expiresAt) > Date.now())))
    )
      return res.status(409).json({ message: "Reservation unavailable" });

    if (!validQuantity(booking.quantity)) {
      return res.status(409).json({ message: limitMessage });
    }

    const paypal = await getClient();
    const url = "/v2/checkout/orders/" + orderId;
    let { data: order } = await paypal.get(url);
    if (!matchesOrder(order, booking))
      return res
        .status(409)
        .json({ message: "PayPal order does not match the saved quote" });

    if (order.status === "APPROVED") {
      if (!processing) await changePaymentState(booking, true);
      try {
        await paypal.post(
          url + "/capture",
          {},
          {
            headers: { "PayPal-Request-Id": "capture-" + orderId },
          },
        );
      } catch (error) {
        const issue = error.response?.data?.details?.[0]?.issue;
        if (issue === "INSTRUMENT_DECLINED") {
          await changePaymentState(booking, false);
          return res
            .status(422)
            .json({ message: "Payment declined. Try another funding source." });
        }
        // The response may have been lost. Check PayPal before confirming.
      }
      order = (await paypal.get(url)).data;
    } else if (!processing) {
      return res.status(409).json({ message: "PayPal approval required" });
    }

    const reference = verifiedCapture(order, booking);
    if (!reference)
      return res.status(202).json({ message: "Awaiting payment verification" });
    await confirmReservation(booking, reference);
    return res.json(await findReservation(booking.reservationId));
  } catch (error) {
    logEvent("sandbox_verification","error",{error});
    const conflict = [
      "ConditionalCheckFailedException",
      "TransactionCanceledException",
    ].includes(error.name);
    return res
      .status(conflict ? 409 : 503)
      .json({ message: "Check reservation status before retrying." });
  }
}
