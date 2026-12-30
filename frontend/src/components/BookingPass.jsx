import { CalendarDays, MapPin } from "lucide-react";
import EventPhoto from "./EventPhoto";
import { dateLabel } from "../utils/format";

export function Artwork({ event, small }) {
  return (
    <div className={"es-art" + (small ? " es-thumb" : "")}>
      <EventPhoto event={event || {}} />
    </div>
  );
}

export default function BookingPass({ booking, children }) {
  const { event, eventId, quantity, reservationId } = booking;
  return (
    <article className="es-pass">
      <Artwork event={event} />
      <div className="es-info">
        <span className="es-label">
          {event?.category || eventId} · {quantity}{" "}
          {quantity === 1 ? "person" : "people"}
        </span>
        <h3>{event?.title || eventId}</h3>
        {event && (
          <>
            <p>
              <CalendarDays size={16} />
              {dateLabel(event.eventDate)} · {event.eventTime}
            </p>
            <p>
              <MapPin size={16} />
              {event.venue}
            </p>
          </>
        )}
        <small className="text-slate-500">
          Ref {reservationId.slice(0, 8).toUpperCase()}
        </small>
      </div>
      <div className="es-stub">{children}</div>
    </article>
  );
}
