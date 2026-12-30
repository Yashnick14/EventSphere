import { reservationAPI } from "./api";

const payments = "/api/v1/payments";
const options = { timeout: 60000 };

export async function getPaymentQuote(id) {
  const { data } = await reservationAPI.post(
    payments + "/quote/" + encodeURIComponent(id), {}, options
  );
  return data;
}

export async function createPaymentOrder(id) {
  const { data } = await reservationAPI.post(
    payments + "/create-order/" + encodeURIComponent(id), {}, options
  );
  return data;
}

export async function capturePayment(id, orderId) {
  const { data } = await reservationAPI.post(
    payments + "/capture-order/" + encodeURIComponent(id), { orderId }, options
  );
  return data;
}
