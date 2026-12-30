import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import EventPhoto from "./EventPhoto";
import { dateLabel } from "../utils/format";

export default function Hero({ events }) {
  const [index, setIndex] = useState(0);
  const event = events[index] || events[0];

  return (
    <section
      aria-label="Featured events"
      className="relative isolate overflow-hidden bg-ink text-white"
    >
      <EventPhoto key={event.eventId} event={event} banner />
      <div className="cinema absolute inset-0" />
      <div className="wrap relative flex min-h-[600px] flex-col justify-end pb-10 pt-44 sm:min-h-[680px] sm:pt-36">
        <p className="mb-4 text-xs font-bold uppercase tracking-[.3em] text-[#5fb2ff]">
          Featured event
        </p>
        <h1
          aria-live="polite"
          className="hero-title max-w-[16ch] text-balance
  text-4xl text-white sm:text-5xl md:text-6xl lg:text-7xl"
        >
          {event.title}
        </h1>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 font-semibold">
          <span className="flex items-center gap-2">
            <CalendarDays size={20} />
            {dateLabel(event.eventDate)}
          </span>
          <span className="flex items-center gap-2">
            <MapPin size={20} />
            {event.venue}
          </span>
        </div>
        <Link
          className="primary mt-7 self-start text-lg"
          to={"/events/" + event.eventId}
        >
          View event <ArrowUpRight size={20} />
        </Link>
        <div className="mt-7 flex">
          {events.map((item, i) => (
            <button
              key={item.eventId}
              aria-label={"Show " + item.title}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className="grid h-10 w-8 place-items-center"
            >
              <span
                className={
                  "size-3 rounded-full " +
                  (i === index ? "bg-[#148bff]" : "bg-white/60")
                }
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
