import { createHash } from "node:crypto";
import { getExchangeRate } from "./exchangeRateService.js";
import axios from "axios";
import { getAccessToken } from "../config/paypal.js";
import { savePaymentQuote } from "../models/reservationModel.js";

// Calculate PayPal payment amount
export async function calculatePayment(booking) {
  // Reuse existing payment quote
  if (booking.paypalQuote) {
    return booking.paypalQuote;
  }

  const rate = await getExchangeRate();

  const amountUSD = (booking.totalAmount / rate).toFixed(2);

  const quote = {
    amountLKR: booking.totalAmount,
    amountUSD,
    exchangeRate: rate,
    currency: "USD",
    createdAt: new Date().toISOString(),
  };

  return await savePaymentQuote(booking, quote);
}

// Create PayPal order
export async function createPayPalOrder(booking) {
  const token = await getAccessToken();

  const quote = await calculatePayment(booking);

  const response = await axios.post(
    `${process.env.PAYPAL_BASE_URL}/v2/checkout/orders`,

    {
      intent: "CAPTURE",

      purchase_units: [
        {
          custom_id: booking.reservationId,

          amount: {
            currency_code: "USD",
            value: quote.amountUSD,
          },
        },
      ],
    },

    {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "PayPal-Request-Id": booking.paymentFailedAt
          ? createHash("sha256").update(booking.reservationId + booking.paymentFailedAt).digest("hex").slice(0, 36)
          : booking.reservationId,
      },

      timeout: 15000,
    },
  );

  return response.data;
}
