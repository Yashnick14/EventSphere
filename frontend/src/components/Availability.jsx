import { useEffect, useState } from "react";
import { getCapacity } from "../services/reservationService";

export default function Availability({ eventId, version }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await getCapacity(eventId);
        if (active) setData(result);
      } catch {
        if (active) setData({ eventId, failed: true });
      }
    }
    load();
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
    };
  }, [eventId, version]);

  return (
    <div className="my-4 rounded-xl bg-blue-50 px-4 py-3 text-sm text-deep" role="status">
      {data?.eventId !== eventId ? "Checking availability…" :
        data.failed ? "Availability unavailable" :
        <><strong>{data.remainingCapacity.toLocaleString()} of {data.totalCapacity.toLocaleString()}</strong>
          {" tickets available"}{data.remainingCapacity === 0 && " · Sold out"}</>}
    </div>
  );
}
