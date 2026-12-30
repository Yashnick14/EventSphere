import useEventDay from "../hooks/useEventDay";
import { toast } from "../services/feedback";
import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";

import { getEvent } from "../services/eventService";
import BookingCard from "../components/BookingCard";
import EventPhoto from "../components/EventPhoto";
import { dateLabel, priceLabel } from "../utils/format";
import useAuth from "../auth/useAuth";

export default function EventDetails() {
  const day = useEventDay();
  const { id } = useParams();
  const { user, loading } = useAuth();
  const isAttendee = user?.groups.includes("Attendee");
  const [event, setEvent] = useState(null);
  const [error, setError] = useState("");

  // Fetch event details
  useEffect(() => {
    async function fetchEvent() {
      try {
        const data = await getEvent(id);

        if (data.status === "PUBLISHED") {
          setEvent(data);
        } else {
          setError("Event not found");
          toast.error("Event not found");
        }
      } catch (error) {
        console.error(error);
        setError("Unable to load this event");
        toast.error("Unable to load this event");
      }
    }

    fetchEvent();
  }, [id]);

  // Loading and error handling
  if (!event) {
    return (
      <div className="bg-ink pb-24 pt-44 text-center text-white">
        <p>{error || "Loading event..."}</p>

        <Link className="underline" to="/events">
          All events
        </Link>
      </div>
    );
  }

  return (
    <>
      {/* Event Banner */}
      <section className="relative isolate bg-ink text-white">
        <EventPhoto event={event} banner />

        <div className="cinema absolute inset-0" />

        <div className="wrap relative pb-14 pt-52">
          <Link to="/events" className="inline-flex items-center gap-2">
            <ArrowLeft size={17} />
            All events
          </Link>

          <p
            className="mt-12 text-sm font-medium uppercase
            tracking-widest text-blue-300"
          >
            {event.category}
          </p>

          <h1
            className="hero-title mt-4 max-w-3xl
            text-4xl sm:text-5xl lg:text-6xl"
          >
            {event.title}
          </h1>
        </div>
      </section>

      {/* Event Details */}
      <section
        className="wrap grid items-start gap-10
        py-12 md:grid-cols-[1fr_350px]"
      >
        <article>
          <h2 className="font-poppins text-2xl font-semibold">
            About this event
          </h2>

          <p className="my-6 max-w-prose leading-8 text-slate-600">
            {event.description}
          </p>

          <p className="flex items-center gap-3 text-sm">
            <CalendarDays className="text-deep" size={20} />
            {dateLabel(event.eventDate)} &middot; {event.eventTime}
          </p>

          <p className="mt-4 flex items-center gap-3 text-sm">
            <MapPin className="text-deep" size={20} />

            {event.venue}
          </p>
        </article>

        {/* Ticket Booking */}
        {event.eventDate < day || event.deletedAt ? (
          <aside className="panel">
            <h2 className="text-xl font-semibold">Expired</h2>
            <p className="mt-2 text-slate-600">This event has ended. Ticket sales are closed.</p>
            <Link to="/events" className="mt-4 block font-medium text-deep">Browse events</Link>
          </aside>
        ) : loading ? (
          <div className="flex items-center justify-center p-10">
            <div
              className="size-8 animate-spin rounded-full
      border-4 border-blue-100 border-t-blue-600"
            />
          </div>
        ) : isAttendee ? (
          <BookingCard
            key={`${user.userId}-${event.eventId}`}
            event={event}
            onEvent={setEvent}
            userId={user.userId}
          />
        ) : (
          <aside
            className="h-fit rounded-2xl border border-slate-200
    bg-white p-6 shadow-sm"
          >
            <p
              className="text-xs font-semibold uppercase
      tracking-widest text-deep"
            >
              Ticket price
            </p>

            <h2 className="mt-3 text-3xl font-semibold text-slate-950">
              {priceLabel(event)}
            </h2>

            <p className="mt-1 text-sm text-slate-500">Per person</p>

            <div className="my-5 border-t border-slate-200" />

            
            {!user ? (
              <>
                <p className="mb-5 text-sm leading-6 text-slate-600">
                  Log in to reserve your tickets and manage your bookings.
                </p>

                <Link
                  to="/login"
                  state={{ from: `/events/${event.eventId}` }}
                  className="primary flex w-full items-center
          justify-center py-3"
                >
                  Log in to book
                </Link>

                <p className="mt-4 text-center text-sm text-slate-500">
                  New to EventSphere?{" "}
                  <Link
                    to="/register"
                    className="font-semibold text-deep hover:underline"
                  >
                    Sign up
                  </Link>
                </p>
              </>
            ) : (
              <p className="text-sm leading-6 text-slate-600">
                Ticket reservations are available exclusively to attendee
                accounts.
              </p>
            )}
          </aside>
        )}
      </section>
    </>
  );
}
