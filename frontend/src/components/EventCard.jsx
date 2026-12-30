import { Link } from "react-router-dom";
import { CalendarDays, MapPin } from "lucide-react";
import EventPhoto from "./EventPhoto";
import { dateLabel, priceLabel } from "../utils/format";

export default function EventCard({ event, expired }) {
  return (
    <Link
      to={"/events/" + event.eventId}
      className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
    >
      <div className="overflow-hidden">
        <EventPhoto event={event} />
      </div>
      <div className="p-5">
        <h3 className="mb-4 text-xl font-extrabold tracking-tight group-hover:text-deep">
          {event.title}
        </h3>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2 text-sm text-slate-600">
            <p className="flex items-center gap-2">
              <CalendarDays size={16} />
              {dateLabel(event.eventDate)}
            </p>
            <p className="flex items-center gap-2">
              <MapPin size={16} />
              {event.venue}
            </p>
          </div>
          <strong className="text-lg font-extrabold text-deep">
            {expired ? "Expired" : priceLabel(event)}
          </strong>
        </div>
      </div>
    </Link>
  );
}
