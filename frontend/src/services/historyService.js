import { ticketingAPI } from "./api";

export async function getEntryHistory() {
  const { data } = await ticketingAPI.get("/api/v1/validations/history");
  return data;
}
