import useEventDay from "../hooks/useEventDay";
import { toast } from "../services/feedback";
import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import EventCard from "../components/EventCard";
import Hero from "../components/Hero";
import { getEvents } from "../services/eventService";

export default function Events({ preview = false }) {
  const day = useEventDay();
  const [catalogue, setEvents] = useState([]);
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get("search") || "";

  // Fetch events
  useEffect(() => {
    async function load() {
      try {
        const data = await getEvents();

        const published = data.filter((event) => event.status === "PUBLISHED");

        published.sort((a, b) => a.eventDate.localeCompare(b.eventDate));

        setEvents(published);
      } catch {
        setError("Failed to load events."); toast.error("Failed to load events.");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const events = preview ? catalogue.filter(item => item.eventDate >= day) : catalogue;
  // Loading and error handling
  if (loading || error || !events.length) {
    return (
      <p
        role="status"
        className="bg-ink px-5 pb-24 pt-44 text-center text-white"
      >
        {loading
          ? "Loading events..."
          : error || (preview ? "No upcoming events." : "No events have been published yet.")}
      </p>
    );
  }

  // Event categories
  const categories = ["All", ...new Set(events.map((event) => event.category))];

  // Search and filter events
  const query = search.trim().toLowerCase();

  const matches = events.filter((event) => {
    const text =
      `${event.title} ${event.venue} ${event.category}`.toLowerCase();

    return (
      text.includes(query) &&
      (category === "All" || category === event.category)
    );
  });

  const visible = preview ? matches.slice(0, 3) : matches;

  const Heading = preview ? "h2" : "h1";

  return (
    <>
      {/* Hero Section */}
      {preview && <Hero events={events.slice(0, 4)} />}

      <section className="wrap py-10 sm:pb-16">
        {/* Heading and View All */}
        <div className="flex items-center justify-between gap-4">
          <Heading
            className="font-poppins text-2xl font-semibold
      tracking-tight text-slate-900 md:text-[28px]"
          >
            {preview ? "Upcoming Events" : "All Events"}
          </Heading>

          {preview && (
            <Link
              to="/events"
              className="flex items-center gap-2 text-sm
        font-medium text-deep transition hover:text-blue-500"
            >
              View all <ArrowRight size={17} />
            </Link>
          )}
        </div>

        {/* Category Filters */}
        <div className="mt-5 mb-7 flex flex-wrap gap-3">
          {categories.map((item) => (
            <button
              key={item}
              onClick={() => setCategory(item)}
              aria-pressed={item === category}
              className={`rounded-full px-6 py-2 text-sm
          font-medium transition-all duration-300 ${
            item === category
              ? "bg-deep text-white"
              : "border border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-deep"
          }`}
            >
              {item}
            </button>
          ))}
        </div>

        {/* Search Results */}
        {search && (
          <p className="mb-6 text-sm text-slate-500">
            Showing results for "{search}"
          </p>
        )}

        {/* Event Cards */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((event) => (
            <EventCard expired={event.eventDate < day} key={event.eventId} event={event} />
          ))}
        </div>

        {/* No Results */}
        {!visible.length && (
          <div className="py-10 text-center">
            <p>No events match your search.</p>

            <button
              className="mt-3 text-deep underline"
              onClick={() => {
                setSearchParams({});
                setCategory("All");
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </section>
    </>
  );
}
