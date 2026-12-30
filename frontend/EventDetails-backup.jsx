import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, MapPin, Ticket } from "lucide-react";

import { eventAPI, reservationAPI } from "../services/api";
import EventPhoto from "../components/EventPhoto";
import { dateLabel, priceLabel } from "../utils/format";

export default function EventDetails() {
  const { id } = useParams();

  const [event, setEvent] = useState(null);
  const [capacity, setCapacity] = useState(null);
  const [error, setError] = useState("");
  const [capacityError, setCapacityError] = useState("");

  // Fetch event details
  useEffect(() => {
    async function fetchEvent() {
      try {
        const response = await eventAPI.get(`/api/v1/events/${id}`);

        if (response.data.status === "PUBLISHED") {
          setEvent(response.data);
        } else {
          setError("Event not found");
        }
      } catch (error) {
        console.error(error);
        setError("Unable to load this event");
      }
    }

    fetchEvent();
  }, [id]);

  // Fetch ticket availability
  useEffect(() => {
    async function fetchCapacity() {
      try {
        const response = await reservationAPI.get(`/api/v1/capacity/${id}`);

        setCapacity(response.data);
      } catch (error) {
        console.error(error);
        setCapacityError("Ticket availability temporarily unavailable");
      }
    }

    fetchCapacity();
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
            {dateLabel(event.eventDate)} • {event.eventTime}
          </p>

          <p className="mt-4 flex items-center gap-3 text-sm">
            <MapPin className="text-deep" size={20} />

            {event.venue}
          </p>
        </article>

        {/* Ticket Booking Card */}
        <aside className="panel shadow-lg">
          <p className="text-sm text-slate-500">Price per ticket</p>

          <p className="mt-2 text-3xl font-semibold text-deep">
            {priceLabel(event)}
          </p>

          <hr className="my-5 border-slate-200" />

          {/* Ticket Availability */}
          {capacityError ? (
            <p className="text-sm text-red-500">{capacityError}</p>
          ) : !capacity ? (
            <p className="text-sm text-slate-500">Checking availability...</p>
          ) : capacity.soldOut ? (
            <p className="font-medium text-red-600">Sold Out</p>
          ) : (
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-green-500" />

              <p className="text-sm font-medium text-green-700">
                {capacity.remainingCapacity} tickets available
              </p>
            </div>
          )}

          {/* Reservation Button */}
          <button
            disabled
            className="mt-6 flex w-full cursor-not-allowed
            items-center justify-center gap-2 rounded-full
            bg-deep px-6 py-3 text-sm font-medium
            text-white opacity-70"
          >
            <Ticket size={18} />

            {capacity?.soldOut ? "Sold Out" : "Reserve Ticket"}
          </button>
        </aside>
      </section>
    </>
  );
}
