import { reservationAPI } from "./api";

const bookings = "/api/v1/reservations";

export async function getCapacity(eventId) {
  const { data } = await reservationAPI.get("/api/v1/capacity/" + encodeURIComponent(eventId));
  return data;
}

export async function getReservation(id) {
  const { data } = await reservationAPI.get(bookings + "/" + encodeURIComponent(id));
  return data;
}

export async function createReservation(request) {
  const { data } = await reservationAPI.post(bookings, request);
  return data;
}

export async function cancelReservation(id) {
  const { data } = await reservationAPI.patch(bookings + "/" + encodeURIComponent(id) + "/cancel");
  return data;
}
