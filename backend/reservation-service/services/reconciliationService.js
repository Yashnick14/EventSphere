import { logEvent } from "../services/observability.js";
import {
  findProcessingPayments,
  confirmReservation,
  changePaymentState,
} from "../models/reservationModel.js";

import {
  sandboxClient,
  matchesOrder,
  verifiedCapture,
} from "./captureService.js";

// Verify interrupted payments
export async function reconcilePayments() {
  let key;
  let paypal;

  do {
    const page = await findProcessingPayments(key);

    for (const booking of page.Items || []) {
      try {
        const orderId = booking.paypalOrderId;

        if (!orderId || !/^[A-Za-z0-9]+$/.test(orderId)) {
          logEvent("invalid_order_id","warn",{correlationId:booking.correlationId});
          continue;
        }

        // Connect to PayPal only when required
        if (!paypal) {
          paypal = await sandboxClient();
        }

        const { data: order } = await paypal.get(
          `/v2/checkout/orders/${orderId}`,
        );

        // Verify payment details
        if (!matchesOrder(order, booking)) {
          logEvent("payment_mismatch","warn",{correlationId:booking.correlationId});
          continue;
        }

        const reference = verifiedCapture(order, booking);

        // Recover successful payments
        if (reference) {
          await confirmReservation(booking, reference);

          logEvent("payment_recovered","info",{correlationId:booking.correlationId});
          continue;
        }

        // Reset voided orders without captures
        const captures = order.purchase_units[0].payments?.captures;

        if (order.status === "VOIDED" && !captures?.length) {
          await changePaymentState(booking, false);

          logEvent("voided_payment_reset","info",{correlationId:booking.correlationId});
        }
      } catch (error) {
        logEvent("payment_recovery_failed","error",{correlationId:booking.correlationId,error});
      }
    }

    key = page.LastEvaluatedKey;
  } while (key);
}

// Run automatically every minute
export function startReconciliationWorker() {
  async function run() {
    try {
      await reconcilePayments();
    } catch (error) {
      logEvent("payment_reconciliation_failed","error",{error});
    } finally {
      setTimeout(run, 60000);
    }
  }

  run();
}
