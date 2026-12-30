import axios from "axios";
import { getAccessToken } from "../config/paypal.js";

export async function sandboxClient() {
  const baseURL = process.env.PAYPAL_BASE_URL;
  const token = await getAccessToken();
  return axios.create({
    baseURL, timeout: 15000, maxRedirects: 0,
    headers: { Authorization: "Bearer " + token, Prefer: "return=representation" }
  });
}

export function matchesOrder(order, booking) {
  const unit = order?.purchase_units?.[0];
  const quote = booking.paypalQuote;
  return order?.id === booking.paypalOrderId && order.intent === "CAPTURE" &&
    order.purchase_units?.length === 1 && unit.custom_id === booking.reservationId &&
    quote?.currency === "USD" && quote.amountLKR === booking.totalAmount &&
    unit.amount?.currency_code === "USD" && unit.amount.value === quote.amountUSD;
}

export function verifiedCapture(order, booking) {
  if (!matchesOrder(order, booking) || order.status !== "COMPLETED") return null;
  const captures = order.purchase_units[0].payments?.captures;
  if (captures?.length !== 1) return null;
  const payment = captures[0];
  if (payment.status !== "COMPLETED" || payment.amount?.currency_code !== "USD" ||
      payment.amount.value !== booking.paypalQuote.amountUSD) return null;
  return payment.id || null;
}
