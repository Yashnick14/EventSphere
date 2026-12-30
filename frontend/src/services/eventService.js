import { eventAPI } from "./api";

const events = "/api/v1/events";

export async function getEvents() {
  const { data } = await eventAPI.get(events);
  return data;
}

export async function getEvent(id) {
  const { data } = await eventAPI.get(events + "/" + encodeURIComponent(id));
  return data;
}
