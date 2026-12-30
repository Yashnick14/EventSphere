import axios from "axios";

// Retrieve capacity from Reservation Service
export async function getEventCapacity(eventId) {
  const url = process.env.RESERVATION_SERVICE_URL;

  const response = await axios.get(
    `${url}/api/v1/capacity/${encodeURIComponent(eventId)}`,
    {
      timeout: 3000,
      maxRedirects: 0,
      signal: AbortSignal.timeout(3500),
    },
  );

  return validateCapacity(response.data, eventId);
}

// Create capacity through internal API
export async function createEventCapacity(eventId, totalCapacity) {
  const key = process.env.CAPACITY_WRITE_KEY;
  const base = new URL(process.env.RESERVATION_SERVICE_URL);

  const local = (["localhost", "127.0.0.1"].includes(base.hostname) || (process.env.EVENTSPHERE_LOCAL_DOCKER === "1" && process.env.NODE_ENV !== "production" && [process.env.LOCAL_RESERVATION_ORIGIN].includes(base.origin)));

  if (!key || key.length < 32 || (base.protocol !== "https:" && !local)) {
    throw new Error("Invalid Reservation Service configuration");
  }

  const url =
    base.origin + "/internal/v1/capacity/" + encodeURIComponent(eventId);

  // Maximum two attempts
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await axios.put(
        url,
        { totalCapacity },
        {
          headers: {
            Authorization: "Bearer " + key,
          },

          timeout: 2000,
          maxRedirects: 0,
          proxy: false,
          signal: AbortSignal.timeout(2500),
        },
      );

      const capacity = validateCapacity(response.data, eventId);

      if (capacity.totalCapacity !== totalCapacity) {
        throw new Error("Capacity mismatch");
      }

      return capacity;
    } catch (error) {
      const status = error.response?.status;

      if (
        attempt ||
        !axios.isAxiosError(error) ||
        (status && ![502, 503, 504].includes(status))
      ) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}

// Send one versioned change. A timeout requires a fresh read.
export async function resizeCapacity(event, seats, totalCapacity) {
  const base = new URL(process.env.RESERVATION_SERVICE_URL);
  const key = process.env.CAPACITY_WRITE_KEY;
  const local = (["localhost", "127.0.0.1"].includes(base.hostname) || (process.env.EVENTSPHERE_LOCAL_DOCKER === "1" && process.env.NODE_ENV !== "production" && [process.env.LOCAL_RESERVATION_ORIGIN].includes(base.origin)));
  if (!key || key.length < 32 || (!local && base.protocol !== "https:")) {
    throw new Error("Invalid capacity service configuration");
  }

  const url = base.origin + "/internal/v1/capacity/" + encodeURIComponent(event.eventId);
  const { data } = await axios.patch(url, {
    previousCapacity: seats.totalCapacity,
    capacityVersion: seats.capacityVersion,
    totalCapacity,
    organiserId: event.organiserId,
    revision: event.revision ?? 0,
  }, {
    headers: { Authorization: "Bearer " + key },
    timeout: 3000, signal: AbortSignal.timeout(3500),
    proxy: false, maxRedirects: 0,
  });

  const result = validateCapacity(data, event.eventId);
  if (result.totalCapacity !== totalCapacity ||
      result.capacityVersion !== seats.capacityVersion + 1) {
    throw new Error("Unexpected capacity response");
  }
  return result;
}

// Validate capacity response
function validateCapacity(capacity, eventId) {
  if (
    !capacity ||
    capacity.eventId !== eventId ||
    !Number.isSafeInteger(capacity.totalCapacity) ||
    !Number.isSafeInteger(capacity.remainingCapacity) ||
    !Number.isSafeInteger(capacity.capacityVersion ?? 0) ||
    (capacity.capacityVersion ?? 0) < 0 ||
    capacity.totalCapacity < 0 ||
    capacity.remainingCapacity < 0 ||
    capacity.remainingCapacity > capacity.totalCapacity
  ) {
    throw new Error("Invalid capacity response");
  }

  return {
    eventId: capacity.eventId,
    capacityVersion: capacity.capacityVersion ?? 0,
    totalCapacity: capacity.totalCapacity,
    remainingCapacity: capacity.remainingCapacity,
  };
}
