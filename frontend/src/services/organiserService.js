import { eventAPI } from "./api";

const path = "/api/v1/organiser/events";

// Get organiser events
export async function listEvents() {
  const { data } = await eventAPI.get(path);

  return data;
}

// Create or update an event
export async function saveEvent(item, action, values) {
  if (!item) {
    const { data } = await eventAPI.post(path, values);

    return data;
  }

  const body = {
    ...values,
    action,
    revision: item.revision ?? 0,
  };

  if (action === "capacity") {
    body.capacityVersion = item.capacityVersion ?? 0;
    body.previousCapacity = item.totalCapacity;
  }

  const { data } = await eventAPI.patch(
    `${path}/${encodeURIComponent(item.eventId)}`,
    body,
    { timeout: 10000 },
  );

  return data;
}

// Delete a cancelled event
export async function deleteEvent(item) {
  await eventAPI.delete(`${path}/${encodeURIComponent(item.eventId)}`, {
    data: {
      revision: item.revision ?? 0,
    },
  });
}

// Get organiser analytics
export async function loadOverview() {
  const { data } = await eventAPI.get(`${path}/analytics`);

  return data;
}
