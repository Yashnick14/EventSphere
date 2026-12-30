import useEventDay from "../../hooks/useEventDay";
import { useOutletContext, useParams } from "react-router-dom";
import EventForm from "../../components/EventForm";

export default function EditEvent() {
  const day = useEventDay();
  const { id } = useParams();
  const { events } = useOutletContext();
  const item = events.find(e => e.eventId === id);
  if (!item || item.eventDate < day || item.status === "CANCELLED") {
    return <p>Event unavailable for editing.</p>;
  }
  return <EventForm item={item}/>;
}
