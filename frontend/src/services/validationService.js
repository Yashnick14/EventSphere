import { ticketingAPI } from "./api";

export async function checkEntry(qrCode, eventId) {
  const { data } = await ticketingAPI.post(
    "/api/v1/validations/scan",
    { qrCode, eventId },
    { validateStatus: status => [200, 400, 404, 409].includes(status) },
  );
  return data;
}

export async function previewEntry(qrCode, eventId) {
  const { data } = await ticketingAPI.post("/api/v1/validations/preview", { qrCode, eventId });
  return data.quantity;
}
