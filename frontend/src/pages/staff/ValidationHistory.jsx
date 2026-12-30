import { Check } from "lucide-react";
import { Artwork } from "../../components/BookingPass";
import { Empty } from "../../components/Portal";

const clock = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Colombo",
});

export default function ValidationHistory({ entries, events }) {
  if (!entries.length) return <Empty title="No entries found">Try another event or date.</Empty>;
  return <ul>{entries.map(row => {
    const event = events.find(e => e.eventId === row.eventId);
    return <li key={row.reference + row.validatedAt} className="es-row">
      <div className="es-line">
        <Artwork event={event} small/>
        <div>
          <h4 className="text-lg font-semibold">{event?.title || row.eventId}</h4>
          <p className="es-muted">Ref {row.reference} · {row.quantity ?? 1} {row.quantity > 1 ? "people" : "person"} admitted</p>
        </div>
      </div>
      <time className="text-sm text-slate-600" dateTime={row.validatedAt}>{clock.format(new Date(row.validatedAt))}</time>
      <span className="es-tag" data-tone="good"><Check size={14}/> Approved</span>
    </li>;
  })}</ul>;
}
