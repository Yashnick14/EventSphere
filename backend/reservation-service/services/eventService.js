import axios from "axios";

// Retrieve event details from Event Service
export async function getBookingEvent(id) {
  const key = process.env.EVENT_LOOKUP_KEY;
  const base = new URL(process.env.EVENT_SERVICE_URL);

  const local = (["localhost", "127.0.0.1"].includes(base.hostname) || (process.env.EVENTSPHERE_LOCAL_DOCKER === "1" && process.env.NODE_ENV !== "production" && [process.env.LOCAL_EVENT_ORIGIN].includes(base.origin)));

  if (!key || key.length < 32 || (base.protocol !== "https:" && !local)) {
    throw new Error("Invalid Event Service configuration");
  }

  const url = base.origin + "/internal/v1/events/" + encodeURIComponent(id);

  // Maximum two attempts
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { data } = await axios.get(url, {
        headers: {
          Authorization: "Bearer " + key,
        },

        timeout: 2000,
        maxRedirects: 0,
        proxy: false,
        signal: AbortSignal.timeout(2500),
      });

      return data;
    } catch (error) {
      const status = error.response?.status;

      // Retry temporary failures only
      if (attempt || (status && ![502, 503, 504].includes(status))) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}
