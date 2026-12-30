import axios from "axios";

async function summary(url, key, ids, fields) {
  const base = new URL(url);
  const local = (["localhost","127.0.0.1"].includes(base.hostname) || (process.env.EVENTSPHERE_LOCAL_DOCKER === "1" && process.env.NODE_ENV !== "production" && [process.env.LOCAL_RESERVATION_ORIGIN, process.env.LOCAL_TICKETING_ORIGIN].includes(base.origin)));
  if (!key || key.length < 32 || (!local && base.protocol !== "https:")) {
    throw new Error("Invalid reporting configuration");
  }

  const result = new Map();
  const all = [...ids];
  const signal = AbortSignal.timeout(3500);
  for (let i = 0; i < all.length; i += 250) {
    const eventIds = all.slice(i, i + 250);
    const { data } = await axios.post(base.origin + "/internal/v1/reports/summary",
      { eventIds }, {
        headers: { Authorization: "Bearer " + key },
        timeout: 3000, signal, maxRedirects: 0, proxy: false,
      });
    if (!Array.isArray(data) || data.length !== eventIds.length) throw new Error("Incomplete report");
    for (const row of data) {
      if (!eventIds.includes(row?.eventId) || result.has(row.eventId) ||
          fields.some(f => !Number.isSafeInteger(row[f]) || row[f] < 0)) {
        throw new Error("Invalid report");
      }
      result.set(row.eventId, Object.fromEntries(fields.map(f => [f, row[f]])));
    }
  }
  return result;
}

export async function readActivity(ids) {
  if (!ids.size) return [new Map(), new Map()];
  return Promise.all([
    summary(process.env.RESERVATION_SERVICE_URL, process.env.RESERVATION_REPORT_KEY,
      ids, ["sold","held","revenue"]),
    summary(process.env.TICKETING_SERVICE_URL, process.env.TICKET_REPORT_KEY,
      ids, ["valid","checkedIn"]),
  ]);
}
